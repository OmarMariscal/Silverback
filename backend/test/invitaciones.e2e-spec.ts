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

describe('Invitaciones (e2e)', () => {
  let ctx: ContextoAppE2E;
  let centroVacanteId: string;
  let centroOcupadoId: string;
  const pass = 'PasswordAdmin123!';
  const jefaCorreo = 'jefa.inv@contraloria.udg.mx';
  const correoInactivo = 'excontralor@udg.mx';

  beforeAll(async () => {
    ctx = await crearAppE2E();
  });

  beforeEach(async () => {
    ctx.mailSpy.limpiar();
    await limpiarBaseDeDatos(ctx.prisma);

    const passwordHash = await bcrypt.hash(pass, 10);

    const jefaUser = await ctx.prisma.usuario.create({
      data: {
        correo: jefaCorreo,
        nombre_completo: 'Jefa Invitaciones',
        password_encriptada: passwordHash,
        rol: RolUsuario.JEFA,
        estado: EstadoUsuario.ACTIVO,
        jefa: { create: {} },
      },
      include: { jefa: true },
    });

    const centroVacante = await ctx.prisma.centroUniversitario.create({
      data: {
        clave: 'CUCEA',
        nombre: 'Centro Universitario Vacante',
        jefa_id: jefaUser.jefa!.id,
      },
    });
    centroVacanteId = centroVacante.id;

    const centroOcupado = await ctx.prisma.centroUniversitario.create({
      data: {
        clave: 'CUCEI',
        nombre: 'Centro Universitario Ocupado',
        jefa_id: jefaUser.jefa!.id,
      },
    });
    centroOcupadoId = centroOcupado.id;

    await ctx.prisma.usuario.create({
      data: {
        correo: 'titular.cucei@udg.mx',
        nombre_completo: 'Titular Activo',
        password_encriptada: passwordHash,
        rol: RolUsuario.CONTRALOR,
        estado: EstadoUsuario.ACTIVO,
        contralor: { create: { centro_id: centroOcupadoId } },
      },
    });

    await ctx.prisma.usuario.create({
      data: {
        correo: correoInactivo,
        nombre_completo: 'Ex Contralor Inactivo',
        password_encriptada: passwordHash,
        rol: RolUsuario.CONTRALOR,
        estado: EstadoUsuario.INACTIVO,
        contralor: { create: { centro_id: null } },
      },
    });
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  it('emite → captura token → valida → acepta con auto-login', async () => {
    const jefaAgent = request.agent(ctx.app.getHttpServer());
    await jefaAgent
      .post('/api/v1/auth/login')
      .set(HEADER_CSRF)
      .send({ correo: jefaCorreo, password: pass })
      .expect(200);

    const correoInvitado = 'nueva.titular@academicos.udg.mx';
    await jefaAgent
      .post('/api/v1/personal/invitaciones')
      .set(HEADER_CSRF)
      .send({
        nombre_completo: 'Nueva Titular',
        correo: correoInvitado,
        rol: RolUsuario.CONTRALOR,
        centro_id: centroVacanteId,
      })
      .expect(201);

    const mail = ctx.mailSpy.ultimaInvitacionPara(correoInvitado);
    expect(mail).toBeDefined();
    const token = extraerTokenDesdeEnlace(mail!.enlaceActivacion);

    await request(ctx.app.getHttpServer())
      .post('/api/v1/auth/invitaciones/validar')
      .set(HEADER_CSRF)
      .send({ token })
      .expect(200);

    const nuevoAgent = request.agent(ctx.app.getHttpServer());
    await nuevoAgent
      .post('/api/v1/auth/invitaciones/aceptar')
      .set(HEADER_CSRF)
      .send({ token, password: 'PasswordSegura123!' })
      .expect(200);

    const meRes = await nuevoAgent.get('/api/v1/auth/me').expect(200);
    expect(meRes.body.centro_id).toBe(centroVacanteId);
  });

  it('rechaza dominio inválido (400), centro ocupado (409) y usuario inactivo (409); soporta reenvío y revocación', async () => {
    const jefaAgent = request.agent(ctx.app.getHttpServer());
    await jefaAgent
      .post('/api/v1/auth/login')
      .set(HEADER_CSRF)
      .send({ correo: jefaCorreo, password: pass })
      .expect(200);

    // 400 DOMINIO_CORREO_NO_PERMITIDO
    await jefaAgent
      .post('/api/v1/personal/invitaciones')
      .set(HEADER_CSRF)
      .send({
        nombre_completo: 'Dominio Externo',
        correo: 'persona@gmail.com',
        rol: RolUsuario.CONTRALOR,
        centro_id: centroVacanteId,
      })
      .expect(400);

    // 409 CENTRO_CON_CONTRALOR_ACTIVO
    await jefaAgent
      .post('/api/v1/personal/invitaciones')
      .set(HEADER_CSRF)
      .send({
        nombre_completo: 'Duplicado Centro',
        correo: 'otro@udg.mx',
        rol: RolUsuario.CONTRALOR,
        centro_id: centroOcupadoId,
      })
      .expect(409);

    // 409 USUARIO_EXISTENTE_INACTIVO
    await jefaAgent
      .post('/api/v1/personal/invitaciones')
      .set(HEADER_CSRF)
      .send({
        nombre_completo: 'Ex Contralor',
        correo: correoInactivo,
        rol: RolUsuario.CONTRALOR,
        centro_id: centroVacanteId,
      })
      .expect(409);

    // Reenvío y revocación
    const emitRes = await jefaAgent
      .post('/api/v1/personal/invitaciones')
      .set(HEADER_CSRF)
      .send({
        nombre_completo: 'Auditor Invitado',
        correo: 'auditor.nuevo@udg.mx',
        rol: RolUsuario.AUDITOR,
        centro_id: centroOcupadoId,
      })
      .expect(201);

    const invitacionId = emitRes.body.id as string;
    await jefaAgent
      .post(`/api/v1/personal/invitaciones/${invitacionId}/reenviar`)
      .set(HEADER_CSRF)
      .expect(200);

    await jefaAgent
      .post(`/api/v1/personal/invitaciones/${invitacionId}/revocar`)
      .set(HEADER_CSRF)
      .expect(200);
  });
});
