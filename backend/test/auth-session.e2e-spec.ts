import { EstadoUsuario, RolUsuario } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import {
  ContextoAppE2E,
  HEADER_CSRF,
  crearAppE2E,
  extraerTokenDesdeEnlace,
  limpiarBaseDeDatos,
} from './helpers/e2e-app.helper';

describe('Auth y Sesión (e2e)', () => {
  let ctx: ContextoAppE2E;
  const correo = 'contralor.auth@udg.mx';
  const passwordInicial = 'PasswordInicial123!';
  const passwordNueva = 'PasswordNueva456!';

  beforeAll(async () => {
    ctx = await crearAppE2E();
  });

  beforeEach(async () => {
    ctx.mailSpy.limpiar();
    await limpiarBaseDeDatos(ctx.prisma);

    const passwordHash = await bcrypt.hash(passwordInicial, 10);
    await ctx.prisma.usuario.create({
      data: {
        correo,
        nombre_completo: 'Contralor Prueba Auth',
        password_encriptada: passwordHash,
        rol: RolUsuario.CONTRALOR,
        estado: EstadoUsuario.ACTIVO,
        contralor: { create: { centro_id: null } },
      },
    });
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  it('login emite cookies HttpOnly, hidrata /auth/me, rota refresh y detecta reuso (401 SESION_REVOCADA)', async () => {
    const agent = request.agent(ctx.app.getHttpServer());

    const loginRes = await agent
      .post('/api/v1/auth/login')
      .set(HEADER_CSRF)
      .send({ correo, password: passwordInicial })
      .expect(200);

    const setCookies = (loginRes.headers['set-cookie'] ?? []) as unknown as string[];
    const refreshCookieV1 = setCookies.find((c) => c.startsWith('sb_refresh_token='));
    expect(refreshCookieV1).toBeDefined();
    expect(setCookies.some((c) => c.includes('HttpOnly'))).toBe(true);

    await agent.get('/api/v1/auth/me').expect(200);

    // Primera rotación de refresh válida
    await agent
      .post('/api/v1/auth/refresh')
      .set(HEADER_CSRF)
      .expect(200);

    // Reuso del refresh token anterior (ya rotado) → 401 SESION_REVOCADA
    const reusoRes = await request(ctx.app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set(HEADER_CSRF)
      .set('Cookie', [refreshCookieV1!.split(';')[0]])
      .expect(401);

    expect(reusoRes.body.violationCode).toBe('SESION_REVOCADA');
  });

  it('bloquea la cuenta tras 5 intentos fallidos consecutivos (429)', async () => {
    for (let i = 0; i < 4; i++) {
      await request(ctx.app.getHttpServer())
        .post('/api/v1/auth/login')
        .set(HEADER_CSRF)
        .send({ correo, password: 'WrongPassword123!' })
        .expect(401);
    }

    const resBloqueo = await request(ctx.app.getHttpServer())
      .post('/api/v1/auth/login')
      .set(HEADER_CSRF)
      .send({ correo, password: 'WrongPassword123!' });

    expect([401, 429]).toContain(resBloqueo.status);

    const resTrasBloqueo = await request(ctx.app.getHttpServer())
      .post('/api/v1/auth/login')
      .set(HEADER_CSRF)
      .send({ correo, password: passwordInicial })
      .expect(429);

    expect(resTrasBloqueo.body.statusCode).toBe(429);
  });

  it('permite cambiar contraseña y recuperación autoservicio anti-enumeración', async () => {
    const agent = request.agent(ctx.app.getHttpServer());

    await agent
      .post('/api/v1/auth/login')
      .set(HEADER_CSRF)
      .send({ correo, password: passwordInicial })
      .expect(200);

    await agent
      .post('/api/v1/auth/cambiar-password')
      .set(HEADER_CSRF)
      .send({
        password_actual: passwordInicial,
        nueva_password: passwordNueva,
      })
      .expect(200);

    // Anti-enumeración: correo inexistente responde igual (200) y no envía correo
    await request(ctx.app.getHttpServer())
      .post('/api/v1/auth/recuperar-password')
      .set(HEADER_CSRF)
      .send({ correo: 'noexiste@udg.mx' })
      .expect(200);
    expect(ctx.mailSpy.ultimaRecuperacionPara('noexiste@udg.mx')).toBeUndefined();

    // Correo existente responde 200 y envía token
    await request(ctx.app.getHttpServer())
      .post('/api/v1/auth/recuperar-password')
      .set(HEADER_CSRF)
      .send({ correo })
      .expect(200);

    const mail = ctx.mailSpy.ultimaRecuperacionPara(correo);
    expect(mail).toBeDefined();
    const token = extraerTokenDesdeEnlace(mail!.enlaceRestablecimiento);

    await request(ctx.app.getHttpServer())
      .post('/api/v1/auth/restablecer-password/validar')
      .set(HEADER_CSRF)
      .send({ token })
      .expect(200);

    await request(ctx.app.getHttpServer())
      .post('/api/v1/auth/restablecer-password')
      .set(HEADER_CSRF)
      .send({ token, nueva_password: passwordInicial })
      .expect(200);
  });
});
