import { EstadoUsuario, RolUsuario } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import {
  ContextoAppE2E,
  HEADER_CSRF,
  crearAppE2E,
  limpiarBaseDeDatos,
} from './helpers/e2e-app.helper';

describe('Centros — CONTRALOR_GENERAL (e2e)', () => {
  let ctx: ContextoAppE2E;
  let jefaUsuarioId: string;
  const pass = 'PasswordCG123!';

  beforeAll(async () => {
    ctx = await crearAppE2E();
  });

  beforeEach(async () => {
    ctx.mailSpy.limpiar();
    await limpiarBaseDeDatos(ctx.prisma);

    const passwordHash = await bcrypt.hash(pass, 10);

    await ctx.prisma.usuario.create({
      data: {
        correo: 'admin.cg@contraloria.udg.mx',
        nombre_completo: 'Contralor General',
        password_encriptada: passwordHash,
        rol: RolUsuario.CONTRALOR_GENERAL,
        estado: EstadoUsuario.ACTIVO,
      },
    });

    const jefa = await ctx.prisma.usuario.create({
      data: {
        correo: 'jefa.cg@contraloria.udg.mx',
        nombre_completo: 'Jefa Prueba',
        password_encriptada: passwordHash,
        rol: RolUsuario.JEFA,
        estado: EstadoUsuario.ACTIVO,
        jefa: { create: {} },
      },
    });
    jefaUsuarioId = jefa.id;
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  it('CONTRALOR_GENERAL crea, edita, lista centros y asigna Jefa; JEFA recibe 403', async () => {
    const adminAgent = request.agent(ctx.app.getHttpServer());
    await adminAgent
      .post('/api/v1/auth/login')
      .set(HEADER_CSRF)
      .send({ correo: 'admin.cg@contraloria.udg.mx', password: pass })
      .expect(200);

    const creado = await adminAgent
      .post('/api/v1/centros')
      .set(HEADER_CSRF)
      .send({
        nombre: 'Centro Universitario de los Altos',
        clave: 'CUALTOS',
      })
      .expect(201);

    const centroId = creado.body.id as string;
    expect(creado.body.clave).toBe('CUALTOS');

    await adminAgent
      .patch(`/api/v1/centros/${centroId}`)
      .set(HEADER_CSRF)
      .send({ nombre: 'CUAltos Oficial', activo: true })
      .expect(200);

    const asignado = await adminAgent
      .patch(`/api/v1/centros/${centroId}/jefa`)
      .set(HEADER_CSRF)
      .send({ jefa_usuario_id: jefaUsuarioId })
      .expect(200);

    expect(asignado.body.jefa?.id).toBe(jefaUsuarioId);

    const listado = await adminAgent.get('/api/v1/centros').expect(200);
    expect(listado.body.data).toHaveLength(1);

    // Rol inferior (JEFA) recibe 403
    const jefaAgent = request.agent(ctx.app.getHttpServer());
    await jefaAgent
      .post('/api/v1/auth/login')
      .set(HEADER_CSRF)
      .send({ correo: 'jefa.cg@contraloria.udg.mx', password: pass })
      .expect(200);

    await jefaAgent.get('/api/v1/centros').expect(403);
    await jefaAgent
      .post('/api/v1/centros')
      .set(HEADER_CSRF)
      .send({ nombre: 'Centro No Autorizado', clave: 'CNA' })
      .expect(403);
  });
});
