import { EstadoPoa, EstadoUsuario, RolUsuario } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import {
  ContextoAppE2E,
  HEADER_CSRF,
  crearAppE2E,
  limpiarBaseDeDatos,
} from './helpers/e2e-app.helper';

describe('Gobernanza, Rotación A↔B y Aislamiento Multi-Jefa (e2e)', () => {
  let ctx: ContextoAppE2E;
  let centroAId: string;
  let centroBId: string;
  let centroJefa2Id: string;
  let contralorAUsuarioId: string;
  let contralorBUsuarioId: string;
  const pass = 'PasswordGov123!';
  const anioActual = new Date().getFullYear();

  beforeAll(async () => {
    ctx = await crearAppE2E();
  });

  beforeEach(async () => {
    ctx.mailSpy.limpiar();
    await limpiarBaseDeDatos(ctx.prisma);

    const passwordHash = await bcrypt.hash(pass, 10);

    const jefa1 = await ctx.prisma.usuario.create({
      data: {
        correo: 'jefa1.gov@contraloria.udg.mx',
        nombre_completo: 'Jefa 1',
        password_encriptada: passwordHash,
        rol: RolUsuario.JEFA,
        estado: EstadoUsuario.ACTIVO,
        jefa: { create: {} },
      },
      include: { jefa: true },
    });

    const jefa2 = await ctx.prisma.usuario.create({
      data: {
        correo: 'jefa2.gov@contraloria.udg.mx',
        nombre_completo: 'Jefa 2',
        password_encriptada: passwordHash,
        rol: RolUsuario.JEFA,
        estado: EstadoUsuario.ACTIVO,
        jefa: { create: {} },
      },
      include: { jefa: true },
    });

    const centroA = await ctx.prisma.centroUniversitario.create({
      data: { clave: 'CUCEI', nombre: 'CUCEI', jefa_id: jefa1.jefa!.id },
    });
    const centroB = await ctx.prisma.centroUniversitario.create({
      data: { clave: 'CUVALLES', nombre: 'CUVALLES', jefa_id: jefa1.jefa!.id },
    });
    const centroC = await ctx.prisma.centroUniversitario.create({
      data: { clave: 'CUCS', nombre: 'CUCS', jefa_id: jefa2.jefa!.id },
    });
    centroAId = centroA.id;
    centroBId = centroB.id;
    centroJefa2Id = centroC.id;

    const uA = await ctx.prisma.usuario.create({
      data: {
        correo: 'contralor.a@udg.mx',
        nombre_completo: 'Contralor A',
        password_encriptada: passwordHash,
        rol: RolUsuario.CONTRALOR,
        estado: EstadoUsuario.ACTIVO,
        contralor: { create: { centro_id: centroAId } },
      },
    });
    const uB = await ctx.prisma.usuario.create({
      data: {
        correo: 'contralor.b@udg.mx',
        nombre_completo: 'Contralor B',
        password_encriptada: passwordHash,
        rol: RolUsuario.CONTRALOR,
        estado: EstadoUsuario.ACTIVO,
        contralor: { create: { centro_id: centroBId } },
      },
    });
    contralorAUsuarioId = uA.id;
    contralorBUsuarioId = uB.id;

    await ctx.prisma.poa.create({
      data: {
        centro_id: centroJefa2Id,
        anio_fiscal: anioActual,
        estado: EstadoPoa.EN_REVISION,
      },
    });
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  it('auto-crea POA BORRADOR idempotente, aísla catálogos y Multi-Jefa, e intercambia Contralores A ↔ B', async () => {
    const jefa1Agent = request.agent(ctx.app.getHttpServer());
    await jefa1Agent
      .post('/api/v1/auth/login')
      .set(HEADER_CSRF)
      .send({ correo: 'jefa1.gov@contraloria.udg.mx', password: pass })
      .expect(200);

    // Aislamiento Multi-Jefa en /catalogos/centros y /centros/:id/poa
    const catJefa1 = await jefa1Agent.get('/api/v1/catalogos/centros').expect(200);
    const claves = (catJefa1.body.data as { clave: string }[]).map((c) => c.clave);
    expect(claves).toContain('CUCEI');
    expect(claves).toContain('CUVALLES');
    expect(claves).not.toContain('CUCS');

    await jefa1Agent.get(`/api/v1/centros/${centroJefa2Id}/poa`).expect(404);

    // Contralor A: auto-POA BORRADOR idempotente + KPIs muestran centro real
    const agentA = request.agent(ctx.app.getHttpServer());
    await agentA
      .post('/api/v1/auth/login')
      .set(HEADER_CSRF)
      .send({ correo: 'contralor.a@udg.mx', password: pass })
      .expect(200);

    const poaA1 = await agentA.get('/api/v1/poas/mi-poa-actual').expect(200);
    const poaA2 = await agentA.get('/api/v1/poas/mi-poa-actual').expect(200);
    expect(poaA1.body.id).toBe(poaA2.body.id);

    const kpisA = await agentA.get('/api/v1/dashboard/contralor/kpis').expect(200);
    expect(kpisA.body.centro_universitario.clave).toBe('CUCEI');

    // Intercambio A ↔ B
    await jefa1Agent
      .post('/api/v1/personal/contralores/intercambiar')
      .set(HEADER_CSRF)
      .send({
        contralor_a_usuario_id: contralorAUsuarioId,
        contralor_b_usuario_id: contralorBUsuarioId,
        motivo: 'Rotación E2E',
      })
      .expect(200);

    // Nuevo login para A refleja inmediatamente el centro B
    const agentARotado = request.agent(ctx.app.getHttpServer());
    await agentARotado
      .post('/api/v1/auth/login')
      .set(HEADER_CSRF)
      .send({ correo: 'contralor.a@udg.mx', password: pass })
      .expect(200);
    const meA = await agentARotado.get('/api/v1/auth/me').expect(200);
    expect(meA.body.centro_id).toBe(centroBId);

    // Desasignación → 403 SIN_CENTRO_ASIGNADO en ruta operativa
    await jefa1Agent
      .patch(`/api/v1/personal/usuarios/${contralorAUsuarioId}/centro`)
      .set(HEADER_CSRF)
      .send({ centro_id: null, motivo: 'Desasignación E2E' })
      .expect(200);

    const agentSinCentro = request.agent(ctx.app.getHttpServer());
    await agentSinCentro
      .post('/api/v1/auth/login')
      .set(HEADER_CSRF)
      .send({ correo: 'contralor.a@udg.mx', password: pass })
      .expect(200);
    await agentSinCentro.get('/api/v1/poas/mi-poa-actual').expect(403);
  });
});
