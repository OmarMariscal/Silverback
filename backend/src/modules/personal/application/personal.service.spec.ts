import { IBitacoraSeguridadPort } from '@core/interfaces/bitacora/bitacora-seguridad-port.interface';
import { TipoEventoSeguridad } from '@core/interfaces/bitacora/tipo-evento-seguridad.enum';
import { IMailPort } from '@core/interfaces/mail/mail-port.interface';
import { SesionUsuario } from '@core/interfaces/sesion-usuario.interface';
import { IUnitOfWork } from '@core/interfaces/unit-of-work.interface';
import { CodigoDeViolacion } from '@domain/codigos/codigo-violado.enum';
import { RecursoNoEncontradoException } from '@domain/excepciones/recurso-no-encontrado.exception';
import { ReglaNegocioException } from '@domain/excepciones/regla-negocio.exception';
import { EstadoInvitacion } from '@domain/personal/estado-invitacion.enum';
import { EstadoUsuario } from '@domain/personal/estado-usuario.enum';
import { InvitacionEntity } from '@domain/personal/invitacion.entity';
import { crearActor } from '@domain/roles/actor.factory';
import { Roles } from '@domain/roles/roles.enum';
import { TransactionHandle } from '@domain/shared/transaction.interface';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { PersonalResponseMapper } from '../infrastructure/mappers/personal-response.mapper';
import { PersonalService } from './personal.service';
import { CentroDestinoRecord } from './ports/centro-destino-record.interface';
import { InvitacionPersonalRecord } from './ports/invitacion-personal-record.interface';
import { IPersonalQueryRepository } from './ports/personal-query-repository.interface';
import { IPersonalRepository } from './ports/personal-repository.interface';
import { PersonalRequestMeta } from './ports/personal-request-meta.interface';
import { UsuarioGestionRecord } from './ports/usuario-gestion-record.interface';

const META: PersonalRequestMeta = {
  ipOrigen: '127.0.0.1',
  userAgent: 'Jest-Test',
};

const JEFA_1_ID = '11111111-1111-4111-8111-111111111111';
const JEFA_2_ID = '22222222-2222-4222-8222-222222222222';
const CG_ID = '00000000-0000-4000-8000-000000000000';
const CENTRO_CUCEI_ID = '11111111-aaaa-4111-8111-111111111111';
const CENTRO_CUVALLES_ID = '22222222-aaaa-4222-8222-222222222222';
const CENTRO_CUCEA_ID = '33333333-aaaa-4333-8333-333333333333';
const CENTRO_CUCS_ID = '44444444-aaaa-4444-8444-444444444444';
const CONTRALOR_A_ID = 'a1111111-1111-4111-8111-111111111111';
const CONTRALOR_B_ID = 'b2222222-2222-4222-8222-222222222222';
const AUDITOR_1_ID = 'c3333333-3333-4333-8333-333333333333';
const INVITACION_1_ID = '77777777-aaaa-4777-8777-777777777777';

function crearSesion(
  rol: Roles,
  usuarioId: string,
  nombreCompleto = 'Mtra. Elena Vázquez',
): SesionUsuario {
  return {
    usuario_id: usuarioId,
    correo: `${rol.toLowerCase()}@academicos.udg.mx`,
    nombre_completo: nombreCompleto,
    rol,
    centro_id: null,
    centro_clave: null,
    centro_nombre: null,
    perfil_id: `perfil-${usuarioId}`,
    token_version: 0,
    sesion_id: 'sesion-1',
    actor: crearActor(rol),
  };
}

function crearUsuarioFixture(
  overrides: Partial<UsuarioGestionRecord> = {},
): UsuarioGestionRecord {
  return {
    id: CONTRALOR_A_ID,
    nombreCompleto: 'Mtro. Braulio Vicente',
    correo: 'braulio@academicos.udg.mx',
    rol: Roles.CONTRALOR,
    estado: EstadoUsuario.ACTIVO,
    fechaBaja: null,
    motivoBaja: null,
    perfilId: 'perfil-contralor-a',
    centro: {
      id: CENTRO_CUCEI_ID,
      clave: 'CUCEI',
      nombre: 'Centro Universitario de Ciencias Exactas e Ingenierías',
    },
    centroActivo: true,
    centroJefaUsuarioId: JEFA_1_ID,
    invitacionOrigenInvitadoPorUsuarioId: JEFA_1_ID,
    ...overrides,
  };
}

function crearCentroFixture(
  overrides: Partial<CentroDestinoRecord> = {},
): CentroDestinoRecord {
  return {
    id: CENTRO_CUCEA_ID,
    clave: 'CUCEA',
    nombre: 'Centro Universitario de Ciencias Económico Administrativas',
    activo: true,
    jefaUsuarioId: JEFA_1_ID,
    contralorActivoUsuarioId: null,
    contralorActivoNombre: null,
    ...overrides,
  };
}

function crearInvitacionFixture(
  overrides?: Partial<{
    id: string;
    rol: Roles;
    centroId: string | null;
    estado: EstadoInvitacion;
    expiraEn: Date;
    invitadoPorUsuarioId: string;
    centroJefaUsuarioId: string | null;
    usuarioCreadoId: string | null;
    fechaAceptacion: Date | null;
    fechaRevocacion: Date | null;
  }>,
): InvitacionPersonalRecord {
  const ahora = new Date();
  const centroId =
    overrides?.centroId !== undefined ? overrides.centroId : CENTRO_CUCEA_ID;
  const estado = overrides?.estado ?? EstadoInvitacion.PENDIENTE;
  const expiraEn =
    overrides?.expiraEn ?? new Date(ahora.getTime() + 48 * 3_600_000);

  const entity = new InvitacionEntity(
    overrides?.id ?? INVITACION_1_ID,
    'laura.mendez@academicos.udg.mx',
    'Mtra. Laura Méndez',
    overrides?.rol ?? Roles.CONTRALOR,
    centroId,
    estado,
    'hash-original-invitacion',
    expiraEn,
    overrides?.invitadoPorUsuarioId ?? JEFA_1_ID,
    overrides?.usuarioCreadoId ?? null,
    new Date(ahora.getTime() - 3_600_000),
    overrides?.fechaAceptacion ?? null,
    overrides?.fechaRevocacion ?? null,
  );

  return {
    entity,
    centro: centroId
      ? {
          id: centroId,
          clave: 'CUCEA',
          nombre: 'Centro Universitario de Ciencias Económico Administrativas',
        }
      : null,
    centroJefaUsuarioId:
      overrides?.centroJefaUsuarioId !== undefined
        ? overrides.centroJefaUsuarioId
        : centroId
          ? JEFA_1_ID
          : null,
  };
}

async function esperarCodigo(
  promesa: Promise<unknown>,
  codigoEsperado: CodigoDeViolacion,
): Promise<ReglaNegocioException> {
  try {
    await promesa;
  } catch (error) {
    expect(error).toBeInstanceOf(ReglaNegocioException);
    const reglaError = error as ReglaNegocioException;
    expect(reglaError.codigoViolado).toBe(codigoEsperado);
    return reglaError;
  }

  throw new Error(`Se esperaba ReglaNegocioException(${codigoEsperado}).`);
}

function crearErrorP2002(
  constraintName: string,
  fields: string[],
): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError(
    `Unique constraint failed on ${constraintName}`,
    {
      code: 'P2002',
      clientVersion: '7.8.0',
      meta: {
        driverAdapterError: {
          cause: {
            constraint: {
              name: constraintName,
              fields,
            },
          },
        },
      },
    },
  );
}

describe('PersonalService', () => {
  const sesionJefa1 = crearSesion(Roles.JEFA, JEFA_1_ID, 'Mtra. Elena Vázquez');
  const sesionCG = crearSesion(
    Roles.CONTRALOR_GENERAL,
    CG_ID,
    'Titular Contraloría General',
  );

  let service: PersonalService;
  let ordenEventos: string[];

  let ejecutarTransaccionMock: jest.Mock;
  let obtenerCentrosActivosResumenMock: jest.Mock;
  let obtenerUsuariosSinCentroResumenMock: jest.Mock;
  let obtenerUsuariosInhabilitadosResumenMock: jest.Mock;
  let contarInvitacionesPendientesMock: jest.Mock;
  let listarInvitacionesMock: jest.Mock;
  let buscarInvitacionPorIdMock: jest.Mock;
  let existeInvitacionPendientePorCorreoMock: jest.Mock;
  let buscarCentroDestinoPorIdMock: jest.Mock;
  let buscarUsuarioPorCorreoMock: jest.Mock;
  let buscarUsuarioPorIdMock: jest.Mock;
  let obtenerJefaUsuarioIdDeUltimoHistorialMock: jest.Mock;
  let obtenerHistorialCentrosDeUsuarioMock: jest.Mock;

  let crearInvitacionMock: jest.Mock;
  let actualizarReenvioInvitacionCondicionalMock: jest.Mock;
  let revocarInvitacionCondicionalMock: jest.Mock;
  let actualizarCentroPerfilMock: jest.Mock;
  let intercambiarCentrosContraloresMock: jest.Mock;
  let cerrarHistorialesAbiertosMock: jest.Mock;
  let abrirHistorialAsignacionMock: jest.Mock;
  let incrementarTokenVersionMock: jest.Mock;
  let desvincularAuditorDePoasEditablesMock: jest.Mock;
  let inhabilitarUsuarioMock: jest.Mock;
  let reactivarUsuarioMock: jest.Mock;
  let revocarTodasSesionesDeUsuarioMock: jest.Mock;
  let invalidarTokensRecuperacionPendientesMock: jest.Mock;
  let crearTokenRecuperacionMock: jest.Mock;

  let enviarInvitacionMock: jest.Mock;
  let enviarRecuperacionPasswordMock: jest.Mock;
  let registrarEventoMock: jest.Mock;

  function construirServicio(
    envOverrides: Record<string, string> = {},
  ): PersonalService {
    const env: Record<string, string> = {
      INVITATION_TTL_HOURS: '72',
      PASSWORD_RESET_TTL_MINUTES: '30',
      ALLOWED_EMAIL_DOMAINS: '',
      FRONTEND_URL: 'http://localhost:3001',
      ...envOverrides,
    };

    const configService = {
      get: jest.fn((key: string, defaultValue?: string) => {
        return env[key] ?? defaultValue;
      }),
    } as unknown as ConfigService;

    const unitOfWork: IUnitOfWork = {
      ejecutarTransaccion: ejecutarTransaccionMock,
    };

    const queryRepo: IPersonalQueryRepository = {
      obtenerCentrosActivosResumen: obtenerCentrosActivosResumenMock,
      obtenerUsuariosSinCentroResumen: obtenerUsuariosSinCentroResumenMock,
      obtenerUsuariosInhabilitadosResumen:
        obtenerUsuariosInhabilitadosResumenMock,
      contarInvitacionesPendientes: contarInvitacionesPendientesMock,
      listarInvitaciones: listarInvitacionesMock,
      buscarInvitacionPorId: buscarInvitacionPorIdMock,
      existeInvitacionPendientePorCorreo:
        existeInvitacionPendientePorCorreoMock,
      buscarCentroDestinoPorId: buscarCentroDestinoPorIdMock,
      buscarUsuarioPorCorreo: buscarUsuarioPorCorreoMock,
      buscarUsuarioPorId: buscarUsuarioPorIdMock,
      obtenerJefaUsuarioIdDeUltimoHistorial:
        obtenerJefaUsuarioIdDeUltimoHistorialMock,
      obtenerHistorialCentrosDeUsuario: obtenerHistorialCentrosDeUsuarioMock,
    };

    const personalRepo: IPersonalRepository = {
      crearInvitacion: crearInvitacionMock,
      actualizarReenvioInvitacionCondicional:
        actualizarReenvioInvitacionCondicionalMock,
      revocarInvitacionCondicional: revocarInvitacionCondicionalMock,
      actualizarCentroPerfil: actualizarCentroPerfilMock,
      intercambiarCentrosContralores: intercambiarCentrosContraloresMock,
      cerrarHistorialesAbiertos: cerrarHistorialesAbiertosMock,
      abrirHistorialAsignacion: abrirHistorialAsignacionMock,
      incrementarTokenVersion: incrementarTokenVersionMock,
      desvincularAuditorDePoasEditables: desvincularAuditorDePoasEditablesMock,
      inhabilitarUsuario: inhabilitarUsuarioMock,
      reactivarUsuario: reactivarUsuarioMock,
      revocarTodasSesionesDeUsuario: revocarTodasSesionesDeUsuarioMock,
      invalidarTokensRecuperacionPendientes:
        invalidarTokensRecuperacionPendientesMock,
      crearTokenRecuperacion: crearTokenRecuperacionMock,
    };

    const mailPort: IMailPort = {
      enviarInvitacion: enviarInvitacionMock,
      enviarRecuperacionPassword: enviarRecuperacionPasswordMock,
    };

    const bitacora: IBitacoraSeguridadPort = {
      registrarEvento: registrarEventoMock,
    };

    return new PersonalService(
      configService,
      unitOfWork,
      mailPort,
      bitacora,
      queryRepo,
      personalRepo,
      new PersonalResponseMapper(),
    );
  }

  beforeEach(() => {
    ordenEventos = [];
    const txFake = {} as TransactionHandle;

    ejecutarTransaccionMock = jest.fn(
      async <T>(trabajo: (tx: TransactionHandle) => Promise<T>): Promise<T> => {
        ordenEventos.push('tx:start');
        const resultado = await trabajo(txFake);
        ordenEventos.push('tx:commit');
        return resultado;
      },
    );

    obtenerCentrosActivosResumenMock = jest.fn().mockResolvedValue([]);
    obtenerUsuariosSinCentroResumenMock = jest.fn().mockResolvedValue([]);
    obtenerUsuariosInhabilitadosResumenMock = jest.fn().mockResolvedValue([]);
    contarInvitacionesPendientesMock = jest.fn().mockResolvedValue(0);
    listarInvitacionesMock = jest.fn().mockResolvedValue([]);
    buscarInvitacionPorIdMock = jest.fn().mockResolvedValue(null);
    existeInvitacionPendientePorCorreoMock = jest.fn().mockResolvedValue(false);
    buscarCentroDestinoPorIdMock = jest.fn().mockResolvedValue(null);
    buscarUsuarioPorCorreoMock = jest.fn().mockResolvedValue(null);
    buscarUsuarioPorIdMock = jest.fn().mockResolvedValue(null);
    obtenerJefaUsuarioIdDeUltimoHistorialMock = jest
      .fn()
      .mockResolvedValue({ tieneHistorial: false, jefaUsuarioId: null });
    obtenerHistorialCentrosDeUsuarioMock = jest.fn().mockResolvedValue([]);

    crearInvitacionMock = jest.fn().mockResolvedValue(undefined);
    actualizarReenvioInvitacionCondicionalMock = jest
      .fn()
      .mockResolvedValue(true);
    revocarInvitacionCondicionalMock = jest.fn().mockResolvedValue(true);
    actualizarCentroPerfilMock = jest.fn().mockResolvedValue(undefined);
    intercambiarCentrosContraloresMock = jest.fn().mockResolvedValue(undefined);
    cerrarHistorialesAbiertosMock = jest.fn().mockResolvedValue(undefined);
    abrirHistorialAsignacionMock = jest.fn().mockResolvedValue(undefined);
    incrementarTokenVersionMock = jest.fn().mockResolvedValue(undefined);
    desvincularAuditorDePoasEditablesMock = jest.fn().mockResolvedValue(0);
    inhabilitarUsuarioMock = jest.fn().mockResolvedValue(undefined);
    reactivarUsuarioMock = jest.fn().mockResolvedValue(undefined);
    revocarTodasSesionesDeUsuarioMock = jest.fn().mockResolvedValue(undefined);
    invalidarTokensRecuperacionPendientesMock = jest
      .fn()
      .mockResolvedValue(undefined);
    crearTokenRecuperacionMock = jest.fn().mockResolvedValue(undefined);

    enviarInvitacionMock = jest.fn(() => {
      ordenEventos.push('mail:invitacion');
      return Promise.resolve();
    });
    enviarRecuperacionPasswordMock = jest.fn(() => {
      ordenEventos.push('mail:recuperacion');
      return Promise.resolve();
    });
    registrarEventoMock = jest.fn().mockResolvedValue(undefined);

    service = construirServicio();
  });

  describe('obtenerResumen', () => {
    it('calcula KPIs y permite_intercambio=true cuando hay >= 2 titulares', async () => {
      obtenerCentrosActivosResumenMock.mockResolvedValue([
        {
          id: CENTRO_CUCEI_ID,
          clave: 'CUCEI',
          nombre: 'CUCEI',
          contralorActual: {
            usuarioId: CONTRALOR_A_ID,
            nombreCompleto: 'Contralor A',
            correo: 'a@academicos.udg.mx',
            fechaAsignacion: new Date('2026-01-15T16:00:00.000Z'),
          },
          auditores: [],
        },
        {
          id: CENTRO_CUVALLES_ID,
          clave: 'CUVALLES',
          nombre: 'CUVALLES',
          contralorActual: {
            usuarioId: CONTRALOR_B_ID,
            nombreCompleto: 'Contralor B',
            correo: 'b@academicos.udg.mx',
            fechaAsignacion: null,
          },
          auditores: [],
        },
        {
          id: CENTRO_CUCEA_ID,
          clave: 'CUCEA',
          nombre: 'CUCEA',
          contralorActual: null,
          auditores: [],
        },
      ]);
      contarInvitacionesPendientesMock.mockResolvedValue(2);
      obtenerUsuariosSinCentroResumenMock.mockResolvedValue([
        {
          usuarioId: 'u-sin-centro',
          nombreCompleto: 'Sin Centro',
          correo: 'sc@academicos.udg.mx',
          rol: Roles.CONTRALOR,
          ultimoCentroClave: 'CUCEA',
          fechaSalida: new Date('2026-12-10T10:00:00.000Z'),
        },
      ]);
      obtenerUsuariosInhabilitadosResumenMock.mockResolvedValue([
        {
          usuarioId: 'u-inactivo',
          nombreCompleto: 'Inactivo',
          correo: 'in@academicos.udg.mx',
          rol: Roles.AUDITOR,
          fechaBaja: new Date('2026-11-01T10:00:00.000Z'),
          motivoBaja: 'Baja institucional definitiva.',
        },
      ]);

      const resultado = await service.obtenerResumen(sesionJefa1);

      expect(resultado.kpis).toEqual({
        total_centros: 3,
        centros_con_titular: 2,
        centros_vacantes: 1,
        invitaciones_pendientes: 2,
        usuarios_sin_centro: 1,
        usuarios_inhabilitados: 1,
        permite_intercambio: true,
      });
      expect(obtenerCentrosActivosResumenMock).toHaveBeenCalledWith({
        usuarioId: JEFA_1_ID,
        rol: Roles.JEFA,
        centroId: null,
        perfilId: sesionJefa1.perfil_id,
      });
    });

    it('marca permite_intercambio=false cuando solo hay 1 titular activo', async () => {
      obtenerCentrosActivosResumenMock.mockResolvedValue([
        {
          id: CENTRO_CUCEI_ID,
          clave: 'CUCEI',
          nombre: 'CUCEI',
          contralorActual: {
            usuarioId: CONTRALOR_A_ID,
            nombreCompleto: 'Contralor A',
            correo: 'a@academicos.udg.mx',
            fechaAsignacion: null,
          },
          auditores: [],
        },
      ]);

      const resultado = await service.obtenerResumen(sesionCG);

      expect(resultado.kpis.permite_intercambio).toBe(false);
      expect(resultado.kpis.centros_vacantes).toBe(0);
    });
  });

  describe('listarInvitaciones', () => {
    it('usa PENDIENTE por defecto', async () => {
      listarInvitacionesMock.mockResolvedValue([crearInvitacionFixture()]);

      const res = await service.listarInvitaciones(sesionJefa1);

      expect(listarInvitacionesMock).toHaveBeenCalledWith(
        expect.objectContaining({ usuarioId: JEFA_1_ID, rol: Roles.JEFA }),
        EstadoInvitacion.PENDIENTE,
      );
      expect(res.data).toHaveLength(1);
      expect(res.data[0].estado).toBe(EstadoInvitacion.PENDIENTE);
    });
  });

  describe('crearInvitacion', () => {
    it('crea invitación, registra bitácora y envía correo fuera de la transacción', async () => {
      buscarCentroDestinoPorIdMock.mockResolvedValue(
        crearCentroFixture({ jefaUsuarioId: JEFA_1_ID }),
      );

      const res = await service.crearInvitacion(
        sesionJefa1,
        {
          nombre_completo: 'Mtra. Laura Méndez',
          correo: '  LAURA.MENDEZ@academicos.udg.mx ',
          rol: Roles.CONTRALOR,
          centro_id: CENTRO_CUCEA_ID,
        },
        META,
      );

      expect(res.correo).toBe('laura.mendez@academicos.udg.mx');
      expect(res.estado).toBe(EstadoInvitacion.PENDIENTE);
      expect(ordenEventos).toEqual([
        'tx:start',
        'tx:commit',
        'mail:invitacion',
      ]);
      expect(registrarEventoMock).toHaveBeenCalledWith(
        expect.objectContaining({
          evento: TipoEventoSeguridad.INVITACION_ENVIADA,
          actorUsuarioId: JEFA_1_ID,
          centroId: CENTRO_CUCEA_ID,
        }),
        expect.anything(),
      );
      expect(enviarInvitacionMock).toHaveBeenCalledWith(
        expect.objectContaining({
          destinatario: 'laura.mendez@academicos.udg.mx',
          centroClave: 'CUCEA',
          expiraEnHoras: 72,
          emitidoPorNombre: sesionJefa1.nombre_completo,
        }),
      );
    });

    it('propaga error de SMTP tras el commit sin silenciarlo', async () => {
      buscarCentroDestinoPorIdMock.mockResolvedValue(
        crearCentroFixture({ jefaUsuarioId: JEFA_1_ID }),
      );
      enviarInvitacionMock.mockRejectedValue(
        new Error('SMTP connection refused'),
      );

      await expect(
        service.crearInvitacion(
          sesionJefa1,
          {
            nombre_completo: 'Mtra. Laura Méndez',
            correo: 'laura.mendez@academicos.udg.mx',
            rol: Roles.CONTRALOR,
            centro_id: CENTRO_CUCEA_ID,
          },
          META,
        ),
      ).rejects.toThrow('SMTP connection refused');

      expect(ordenEventos).toEqual(['tx:start', 'tx:commit']);
      expect(crearInvitacionMock).toHaveBeenCalledTimes(1);
    });

    it('rechaza dominio fuera de ALLOWED_EMAIL_DOMAINS con DOMINIO_CORREO_NO_PERMITIDO', async () => {
      service = construirServicio({
        ALLOWED_EMAIL_DOMAINS: 'academicos.udg.mx',
      });

      await esperarCodigo(
        service.crearInvitacion(
          sesionJefa1,
          {
            nombre_completo: 'Externo Prueba',
            correo: 'externo@gmail.com',
            rol: Roles.AUDITOR,
            centro_id: null,
          },
          META,
        ),
        CodigoDeViolacion.DOMINIO_CORREO_NO_PERMITIDO,
      );
    });

    it('rechaza que JEFA invite rol JEFA sin consultar centros', async () => {
      await esperarCodigo(
        service.crearInvitacion(
          sesionJefa1,
          {
            nombre_completo: 'Otra Jefa',
            correo: 'otra.jefa@academicos.udg.mx',
            rol: Roles.JEFA,
            centro_id: null,
          },
          META,
        ),
        CodigoDeViolacion.ROL_INVALIDO,
      );
      expect(buscarCentroDestinoPorIdMock).not.toHaveBeenCalled();
    });

    it('devuelve 409 USUARIO_EXISTENTE_INACTIVO con detalles cuando el inactivo pertenece a la jurisdicción', async () => {
      const fechaBaja = new Date('2026-11-10T18:00:00.000Z');
      buscarUsuarioPorCorreoMock.mockResolvedValue(
        crearUsuarioFixture({
          id: '44444444-4444-4444-8444-444444444444',
          nombreCompleto: 'Lic. Patricia Herrera Ríos',
          correo: 'patricia.herrera@academicos.udg.mx',
          rol: Roles.CONTRALOR,
          estado: EstadoUsuario.INACTIVO,
          centro: null,
          centroJefaUsuarioId: null,
          fechaBaja,
          motivoBaja: 'Cambio de adscripción fuera de la red.',
        }),
      );
      obtenerJefaUsuarioIdDeUltimoHistorialMock.mockResolvedValue({
        tieneHistorial: true,
        jefaUsuarioId: JEFA_1_ID,
      });

      const error = await esperarCodigo(
        service.crearInvitacion(
          sesionJefa1,
          {
            nombre_completo: 'Lic. Patricia Herrera Ríos',
            correo: 'patricia.herrera@academicos.udg.mx',
            rol: Roles.CONTRALOR,
            centro_id: null,
          },
          META,
        ),
        CodigoDeViolacion.USUARIO_EXISTENTE_INACTIVO,
      );

      expect(error.detalles).toEqual({
        usuario_id: '44444444-4444-4444-8444-444444444444',
        nombre_completo: 'Lic. Patricia Herrera Ríos',
        rol: Roles.CONTRALOR,
        fecha_baja: '2026-11-10T18:00:00.000Z',
        motivo_baja: 'Cambio de adscripción fuera de la red.',
      });
    });

    it('devuelve 409 CORREO_YA_REGISTRADO sin detalles cuando el inactivo pertenece a otra Jefatura', async () => {
      buscarUsuarioPorCorreoMock.mockResolvedValue(
        crearUsuarioFixture({
          id: '44444444-4444-4444-8444-444444444444',
          correo: 'ajena@academicos.udg.mx',
          estado: EstadoUsuario.INACTIVO,
          centro: null,
          centroJefaUsuarioId: null,
          motivoBaja: 'Motivo confidencial de otra Jefatura.',
        }),
      );
      obtenerJefaUsuarioIdDeUltimoHistorialMock.mockResolvedValue({
        tieneHistorial: true,
        jefaUsuarioId: JEFA_2_ID,
      });

      const error = await esperarCodigo(
        service.crearInvitacion(
          sesionJefa1,
          {
            nombre_completo: 'Usuario Ajeno',
            correo: 'ajena@academicos.udg.mx',
            rol: Roles.CONTRALOR,
            centro_id: null,
          },
          META,
        ),
        CodigoDeViolacion.CORREO_YA_REGISTRADO,
      );

      expect(error.detalles).toBeUndefined();
    });

    it('devuelve 409 CENTRO_CON_CONTRALOR_ACTIVO con detalles exactos', async () => {
      buscarCentroDestinoPorIdMock.mockResolvedValue(
        crearCentroFixture({
          id: CENTRO_CUCEI_ID,
          clave: 'CUCEI',
          jefaUsuarioId: JEFA_1_ID,
          contralorActivoUsuarioId: CONTRALOR_A_ID,
          contralorActivoNombre: 'Mtro. Braulio Vicente',
        }),
      );

      const error = await esperarCodigo(
        service.crearInvitacion(
          sesionJefa1,
          {
            nombre_completo: 'Nuevo Titular',
            correo: 'nuevo@academicos.udg.mx',
            rol: Roles.CONTRALOR,
            centro_id: CENTRO_CUCEI_ID,
          },
          META,
        ),
        CodigoDeViolacion.CENTRO_CON_CONTRALOR_ACTIVO,
      );

      expect(error.detalles).toEqual({
        centro_id: CENTRO_CUCEI_ID,
        centro_clave: 'CUCEI',
        contralor_actual_nombre: 'Mtro. Braulio Vicente',
      });
    });

    it('mapea P2002 del índice parcial invitacion_correo_pendiente_uniq a INVITACION_PENDIENTE_EXISTENTE', async () => {
      crearInvitacionMock.mockRejectedValue(
        crearErrorP2002('invitacion_correo_pendiente_uniq', ['correo']),
      );

      await esperarCodigo(
        service.crearInvitacion(
          sesionJefa1,
          {
            nombre_completo: 'Laura Concurrente',
            correo: 'laura@academicos.udg.mx',
            rol: Roles.AUDITOR,
            centro_id: null,
          },
          META,
        ),
        CodigoDeViolacion.INVITACION_PENDIENTE_EXISTENTE,
      );
    });
  });

  describe('reenviarInvitacion y revocarInvitacion', () => {
    it('reenvía invitación rotando token y propagando error SMTP tras el commit', async () => {
      buscarInvitacionPorIdMock.mockResolvedValue(
        crearInvitacionFixture({
          centroId: CENTRO_CUCEA_ID,
          centroJefaUsuarioId: JEFA_1_ID,
        }),
      );
      enviarInvitacionMock.mockRejectedValue(new Error('SMTP timeout'));

      await expect(
        service.reenviarInvitacion(sesionJefa1, INVITACION_1_ID, META),
      ).rejects.toThrow('SMTP timeout');

      expect(actualizarReenvioInvitacionCondicionalMock).toHaveBeenCalledTimes(
        1,
      );
      expect(registrarEventoMock).toHaveBeenCalledWith(
        expect.objectContaining({
          evento: TipoEventoSeguridad.INVITACION_REENVIADA,
        }),
        expect.anything(),
      );
    });

    it('bloquea IDOR Multi-Jefa en invitaciones sin centro emitidas por otra Jefa', async () => {
      buscarInvitacionPorIdMock.mockResolvedValue(
        crearInvitacionFixture({
          centroId: null,
          centroJefaUsuarioId: null,
          invitadoPorUsuarioId: JEFA_2_ID,
        }),
      );

      await esperarCodigo(
        service.revocarInvitacion(sesionJefa1, INVITACION_1_ID, META),
        CodigoDeViolacion.ACCESO_DENEGADO,
      );
    });

    it('permite revocar una invitación PENDIENTE incluso si ya expiró', async () => {
      buscarInvitacionPorIdMock.mockResolvedValue(
        crearInvitacionFixture({
          expiraEn: new Date(Date.now() - 60_000),
        }),
      );

      const res = await service.revocarInvitacion(
        sesionJefa1,
        INVITACION_1_ID,
        META,
      );

      expect(res.mensaje).toBe(
        'La invitación ha sido revocada y su enlace quedó invalidado.',
      );
      expect(registrarEventoMock).toHaveBeenCalledWith(
        expect.objectContaining({
          evento: TipoEventoSeguridad.INVITACION_REVOCADA,
        }),
        expect.anything(),
      );
    });
  });

  describe('cambiarCentroUsuario', () => {
    it('traslada un AUDITOR cerrando/abriendo historial, subiendo token_version y desvinculando POAs editables', async () => {
      buscarUsuarioPorIdMock.mockResolvedValue(
        crearUsuarioFixture({
          id: AUDITOR_1_ID,
          rol: Roles.AUDITOR,
          perfilId: 'perfil-auditor-1',
        }),
      );
      buscarCentroDestinoPorIdMock.mockResolvedValue(
        crearCentroFixture({
          id: CENTRO_CUVALLES_ID,
          clave: 'CUVALLES',
          jefaUsuarioId: JEFA_1_ID,
        }),
      );
      desvincularAuditorDePoasEditablesMock.mockResolvedValue(2);

      const res = await service.cambiarCentroUsuario(
        sesionJefa1,
        AUDITOR_1_ID,
        { centro_id: CENTRO_CUVALLES_ID, motivo: 'Rotación anual' },
        META,
      );

      expect(res.centro_anterior?.clave).toBe('CUCEI');
      expect(res.centro_nuevo?.clave).toBe('CUVALLES');
      expect(cerrarHistorialesAbiertosMock).toHaveBeenCalledWith(
        AUDITOR_1_ID,
        expect.any(Date),
        expect.anything(),
      );
      expect(abrirHistorialAsignacionMock).toHaveBeenCalledWith(
        AUDITOR_1_ID,
        CENTRO_CUVALLES_ID,
        Roles.AUDITOR,
        expect.any(Date),
        'Rotación anual',
        JEFA_1_ID,
        expect.anything(),
      );
      expect(incrementarTokenVersionMock).toHaveBeenCalledWith(
        AUDITOR_1_ID,
        expect.anything(),
      );
      expect(desvincularAuditorDePoasEditablesMock).toHaveBeenCalledWith(
        'perfil-auditor-1',
        CENTRO_CUCEI_ID,
        expect.anything(),
      );
      expect(registrarEventoMock).toHaveBeenCalledWith(
        expect.objectContaining({
          evento: TipoEventoSeguridad.USUARIO_TRASLADADO,
          detalles: expect.objectContaining({
            actividades_desvinculadas: 2,
          }) as Record<string, unknown>,
        }),
        expect.anything(),
      );
    });

    it('permite desasignar a null un CONTRALOR dejándolo sin centro', async () => {
      buscarUsuarioPorIdMock.mockResolvedValue(crearUsuarioFixture());

      const res = await service.cambiarCentroUsuario(
        sesionJefa1,
        CONTRALOR_A_ID,
        { centro_id: null },
        META,
      );

      expect(res.centro_nuevo).toBeNull();
      expect(actualizarCentroPerfilMock).toHaveBeenCalledWith(
        Roles.CONTRALOR,
        'perfil-contralor-a',
        null,
        expect.anything(),
      );
      expect(abrirHistorialAsignacionMock).not.toHaveBeenCalled();
    });

    it('bloquea traslado si último historial pertenece a otra Jefatura aunque invitacion_origen sea propia', async () => {
      buscarUsuarioPorIdMock.mockResolvedValue(
        crearUsuarioFixture({
          centro: null,
          centroJefaUsuarioId: null,
          invitacionOrigenInvitadoPorUsuarioId: JEFA_1_ID,
        }),
      );
      obtenerJefaUsuarioIdDeUltimoHistorialMock.mockResolvedValue({
        tieneHistorial: true,
        jefaUsuarioId: JEFA_2_ID,
      });

      await esperarCodigo(
        service.cambiarCentroUsuario(
          sesionJefa1,
          CONTRALOR_A_ID,
          { centro_id: null },
          META,
        ),
        CodigoDeViolacion.ACCESO_DENEGADO,
      );
    });

    it('mapea P2002 sobre centro_id a 409 CENTRO_CON_CONTRALOR_ACTIVO', async () => {
      buscarUsuarioPorIdMock.mockResolvedValue(
        crearUsuarioFixture({ centro: null, centroJefaUsuarioId: JEFA_1_ID }),
      );
      obtenerJefaUsuarioIdDeUltimoHistorialMock.mockResolvedValue({
        tieneHistorial: true,
        jefaUsuarioId: JEFA_1_ID,
      });
      buscarCentroDestinoPorIdMock
        .mockResolvedValueOnce(
          crearCentroFixture({
            id: CENTRO_CUCEA_ID,
            clave: 'CUCEA',
            contralorActivoUsuarioId: null,
          }),
        )
        .mockResolvedValueOnce(
          crearCentroFixture({
            id: CENTRO_CUCEA_ID,
            clave: 'CUCEA',
            contralorActivoUsuarioId: CONTRALOR_B_ID,
            contralorActivoNombre: 'Contralor Ganador',
          }),
        );
      actualizarCentroPerfilMock.mockRejectedValue(
        crearErrorP2002('Contralor_centro_id_key', ['centro_id']),
      );

      const error = await esperarCodigo(
        service.cambiarCentroUsuario(
          sesionJefa1,
          CONTRALOR_A_ID,
          { centro_id: CENTRO_CUCEA_ID },
          META,
        ),
        CodigoDeViolacion.CENTRO_CON_CONTRALOR_ACTIVO,
      );

      expect(error.detalles).toEqual({
        centro_id: CENTRO_CUCEA_ID,
        centro_clave: 'CUCEA',
        contralor_actual_nombre: 'Contralor Ganador',
      });
    });
  });

  describe('intercambiarContralores', () => {
    it('ejecuta intercambio atómico A <-> B, actualiza historiales y sube token_version en orden determinista', async () => {
      const usuarioA = crearUsuarioFixture({
        id: CONTRALOR_B_ID,
        perfilId: 'perfil-b',
        centro: {
          id: CENTRO_CUVALLES_ID,
          clave: 'CUVALLES',
          nombre: 'CUVALLES',
        },
      });
      const usuarioB = crearUsuarioFixture({
        id: CONTRALOR_A_ID,
        perfilId: 'perfil-a',
        centro: { id: CENTRO_CUCEI_ID, clave: 'CUCEI', nombre: 'CUCEI' },
      });

      buscarUsuarioPorIdMock
        .mockResolvedValueOnce(usuarioA)
        .mockResolvedValueOnce(usuarioB);

      const res = await service.intercambiarContralores(
        sesionJefa1,
        {
          contralor_a_usuario_id: CONTRALOR_B_ID,
          contralor_b_usuario_id: CONTRALOR_A_ID,
          motivo: 'Rotación bienal',
        },
        META,
      );

      expect(res.contralor_a.centro_nuevo?.clave).toBe('CUCEI');
      expect(res.contralor_b.centro_nuevo?.clave).toBe('CUVALLES');
      expect(intercambiarCentrosContraloresMock).toHaveBeenCalledWith(
        'perfil-b',
        CENTRO_CUVALLES_ID,
        'perfil-a',
        CENTRO_CUCEI_ID,
        expect.anything(),
      );
      expect(cerrarHistorialesAbiertosMock).toHaveBeenCalledTimes(2);
      expect(abrirHistorialAsignacionMock).toHaveBeenCalledTimes(2);
      expect(
        incrementarTokenVersionMock.mock.calls.map(
          (llamada: unknown[]) => llamada[0],
        ),
      ).toEqual([CONTRALOR_A_ID, CONTRALOR_B_ID]);
      expect(registrarEventoMock).toHaveBeenCalledWith(
        expect.objectContaining({
          evento: TipoEventoSeguridad.CONTRALORES_INTERCAMBIADOS,
        }),
        expect.anything(),
      );
    });

    it('rechaza intercambio cuando un centro está bajo otra Jefatura', async () => {
      buscarUsuarioPorIdMock
        .mockResolvedValueOnce(crearUsuarioFixture())
        .mockResolvedValueOnce(
          crearUsuarioFixture({
            id: CONTRALOR_B_ID,
            centro: { id: CENTRO_CUCS_ID, clave: 'CUCS', nombre: 'CUCS' },
            centroJefaUsuarioId: JEFA_2_ID,
          }),
        );

      await esperarCodigo(
        service.intercambiarContralores(
          sesionJefa1,
          {
            contralor_a_usuario_id: CONTRALOR_A_ID,
            contralor_b_usuario_id: CONTRALOR_B_ID,
          },
          META,
        ),
        CodigoDeViolacion.ACCESO_DENEGADO,
      );
    });
  });

  describe('inhabilitarUsuario', () => {
    it('emite 400 DATOS_INSUFICIENTES desde dominio si motivo_baja tiene menos de 10 chars útiles', async () => {
      buscarUsuarioPorIdMock.mockResolvedValue(crearUsuarioFixture());

      await esperarCodigo(
        service.inhabilitarUsuario(
          sesionJefa1,
          CONTRALOR_A_ID,
          { motivo_baja: '   corto   ' },
          META,
        ),
        CodigoDeViolacion.DATOS_INSUFICIENTES,
      );
    });

    it('aplica baja lógica, libera centro, revoca sesiones, invalida tokens y desvincula POAs editables', async () => {
      buscarUsuarioPorIdMock.mockResolvedValue(
        crearUsuarioFixture({
          id: AUDITOR_1_ID,
          rol: Roles.AUDITOR,
          perfilId: 'perfil-auditor-1',
        }),
      );

      const res = await service.inhabilitarUsuario(
        sesionJefa1,
        AUDITOR_1_ID,
        { motivo_baja: 'Cambio de adscripción definitivo.' },
        META,
      );

      expect(res.estado).toBe(EstadoUsuario.INACTIVO);
      expect(res.centro).toBeNull();
      expect(inhabilitarUsuarioMock).toHaveBeenCalledTimes(1);
      expect(actualizarCentroPerfilMock).toHaveBeenCalledWith(
        Roles.AUDITOR,
        'perfil-auditor-1',
        null,
        expect.anything(),
      );
      expect(cerrarHistorialesAbiertosMock).toHaveBeenCalledTimes(1);
      expect(revocarTodasSesionesDeUsuarioMock).toHaveBeenCalledTimes(1);
      expect(invalidarTokensRecuperacionPendientesMock).toHaveBeenCalledTimes(
        1,
      );
      expect(desvincularAuditorDePoasEditablesMock).toHaveBeenCalledWith(
        'perfil-auditor-1',
        CENTRO_CUCEI_ID,
        expect.anything(),
      );
      expect(registrarEventoMock).toHaveBeenCalledWith(
        expect.objectContaining({
          evento: TipoEventoSeguridad.USUARIO_INHABILITADO,
        }),
        expect.anything(),
      );
    });
  });

  describe('reactivarUsuario', () => {
    it('reactiva usuario inactivo con centro vacante y abre historial', async () => {
      buscarUsuarioPorIdMock.mockResolvedValue(
        crearUsuarioFixture({
          estado: EstadoUsuario.INACTIVO,
          centro: null,
          centroJefaUsuarioId: null,
        }),
      );
      obtenerJefaUsuarioIdDeUltimoHistorialMock.mockResolvedValue({
        tieneHistorial: true,
        jefaUsuarioId: JEFA_1_ID,
      });
      buscarCentroDestinoPorIdMock.mockResolvedValue(
        crearCentroFixture({ id: CENTRO_CUCEA_ID, clave: 'CUCEA' }),
      );

      const res = await service.reactivarUsuario(
        sesionJefa1,
        CONTRALOR_A_ID,
        { centro_id: CENTRO_CUCEA_ID },
        META,
      );

      expect(res.estado).toBe(EstadoUsuario.ACTIVO);
      expect(res.centro?.clave).toBe('CUCEA');
      expect(reactivarUsuarioMock).toHaveBeenCalledWith(
        CONTRALOR_A_ID,
        expect.anything(),
      );
      expect(abrirHistorialAsignacionMock).toHaveBeenCalledTimes(1);
      expect(registrarEventoMock).toHaveBeenCalledWith(
        expect.objectContaining({
          evento: TipoEventoSeguridad.USUARIO_REACTIVADO,
        }),
        expect.anything(),
      );
    });
  });

  describe('enviarRecuperacion', () => {
    it('permite a CONTRALOR_GENERAL asistir recuperación de una JEFA activa', async () => {
      buscarUsuarioPorIdMock.mockResolvedValue(
        crearUsuarioFixture({
          id: JEFA_1_ID,
          rol: Roles.JEFA,
          centro: null,
          centroJefaUsuarioId: null,
          perfilId: 'perfil-jefa-1',
        }),
      );

      const res = await service.enviarRecuperacion(sesionCG, JEFA_1_ID, META);

      expect(res.mensaje).toBe(
        'Se envió un enlace temporal de recuperación de contraseña al correo del usuario.',
      );
      expect(invalidarTokensRecuperacionPendientesMock).toHaveBeenCalledWith(
        JEFA_1_ID,
        expect.any(Date),
        expect.anything(),
      );
      expect(crearTokenRecuperacionMock).toHaveBeenCalledWith(
        JEFA_1_ID,
        expect.any(String),
        expect.any(Date),
        CG_ID,
        expect.anything(),
      );
      expect(enviarRecuperacionPasswordMock).toHaveBeenCalledWith(
        expect.objectContaining({
          asistidoPorJefatura: true,
          expiraEnMinutos: 30,
        }),
      );
      expect(ordenEventos).toEqual([
        'tx:start',
        'tx:commit',
        'mail:recuperacion',
      ]);
    });

    it('propaga error SMTP tras commit en recuperación asistida', async () => {
      buscarUsuarioPorIdMock.mockResolvedValue(crearUsuarioFixture());
      enviarRecuperacionPasswordMock.mockRejectedValue(new Error('SMTP down'));

      await expect(
        service.enviarRecuperacion(sesionJefa1, CONTRALOR_A_ID, META),
      ).rejects.toThrow('SMTP down');

      expect(ordenEventos).toEqual(['tx:start', 'tx:commit']);
      expect(crearTokenRecuperacionMock).toHaveBeenCalledTimes(1);
    });

    it('rechaza que JEFA asista recuperación de otra JEFA o usuario fuera de jurisdicción', async () => {
      buscarUsuarioPorIdMock.mockResolvedValueOnce(
        crearUsuarioFixture({
          id: JEFA_2_ID,
          rol: Roles.JEFA,
          centro: null,
          centroJefaUsuarioId: null,
        }),
      );

      await esperarCodigo(
        service.enviarRecuperacion(sesionJefa1, JEFA_2_ID, META),
        CodigoDeViolacion.ROL_INVALIDO,
      );

      buscarUsuarioPorIdMock.mockResolvedValueOnce(
        crearUsuarioFixture({ centroJefaUsuarioId: JEFA_2_ID }),
      );

      await esperarCodigo(
        service.enviarRecuperacion(sesionJefa1, CONTRALOR_A_ID, META),
        CodigoDeViolacion.ACCESO_DENEGADO,
      );
    });

    it('rechaza enviar recuperación a una cuenta INACTIVO', async () => {
      buscarUsuarioPorIdMock.mockResolvedValue(
        crearUsuarioFixture({
          estado: EstadoUsuario.INACTIVO,
          centro: null,
          centroJefaUsuarioId: null,
        }),
      );
      obtenerJefaUsuarioIdDeUltimoHistorialMock.mockResolvedValue({
        tieneHistorial: true,
        jefaUsuarioId: JEFA_1_ID,
      });

      await esperarCodigo(
        service.enviarRecuperacion(sesionJefa1, CONTRALOR_A_ID, META),
        CodigoDeViolacion.ESTADO_INVALIDO,
      );
    });
  });

  describe('obtenerHistorialCentros', () => {
    it('devuelve historial mapeado y rechaza 404/403 adecuadamente', async () => {
      buscarUsuarioPorIdMock.mockResolvedValueOnce(null);
      await expect(
        service.obtenerHistorialCentros(sesionJefa1, CONTRALOR_A_ID),
      ).rejects.toBeInstanceOf(RecursoNoEncontradoException);

      buscarUsuarioPorIdMock.mockResolvedValueOnce(
        crearUsuarioFixture({ centroJefaUsuarioId: JEFA_2_ID }),
      );
      await esperarCodigo(
        service.obtenerHistorialCentros(sesionJefa1, CONTRALOR_A_ID),
        CodigoDeViolacion.ACCESO_DENEGADO,
      );

      buscarUsuarioPorIdMock.mockResolvedValueOnce(crearUsuarioFixture());
      obtenerHistorialCentrosDeUsuarioMock.mockResolvedValueOnce([
        {
          id: 'hist-1',
          centro: {
            id: CENTRO_CUCEI_ID,
            clave: 'CUCEI',
            nombre: 'CUCEI',
          },
          rol: Roles.CONTRALOR,
          fechaInicio: new Date('2026-01-15T16:00:00.000Z'),
          fechaFin: null,
          motivo: 'Asignación inicial migrada',
          asignadoPor: { id: JEFA_1_ID, nombreCompleto: 'Mtra. Elena Vázquez' },
        },
      ]);

      const res = await service.obtenerHistorialCentros(
        sesionJefa1,
        CONTRALOR_A_ID,
      );
      expect(res.usuario.id).toBe(CONTRALOR_A_ID);
      expect(res.historial).toHaveLength(1);
      expect(res.historial[0].fecha_inicio).toBe('2026-01-15T16:00:00.000Z');
      expect(res.historial[0].fecha_fin).toBeNull();
    });
  });
});
