import { IBitacoraSeguridadPort } from '@core/interfaces/bitacora/bitacora-seguridad-port.interface';
import { TipoEventoSeguridad } from '@core/interfaces/bitacora/tipo-evento-seguridad.enum';
import { IMailPort } from '@core/interfaces/mail/mail-port.interface';
import { SesionUsuario } from '@core/interfaces/sesion-usuario.interface';
import { IUnitOfWork } from '@core/interfaces/unit-of-work.interface';
import { CodigoDeViolacion } from '@domain/codigos/codigo-violado.enum';
import { ReglaNegocioException } from '@domain/excepciones/regla-negocio.exception';
import { EstadoInvitacion } from '@domain/personal/estado-invitacion.enum';
import { EstadoUsuario } from '@domain/personal/estado-usuario.enum';
import { InvitacionEntity } from '@domain/personal/invitacion.entity';
import { crearActor } from '@domain/roles/actor.factory';
import { Roles } from '@domain/roles/roles.enum';
import { TransactionHandle } from '@domain/shared/transaction.interface';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { AuthRequestMeta } from './interfaces/auth-request-meta.interface';
import { IAuthUsuarioRepository } from './interfaces/auth-usuario-repository.interface';
import { IInvitacionAuthRepository } from './interfaces/invitacion-auth-repository.interface';
import { InvitacionAuthRecord } from './interfaces/invitacion-auth-record.interface';
import { ISesionUsuarioRepository } from './interfaces/sesion-usuario-repository.interface';
import { ITokenRecuperacionRepository } from './interfaces/token-recuperacion-repository.interface';
import { UsuarioAuthRecord } from './interfaces/usuario-auth-record.interface';
import { AuthSesionMapper } from './mappers/auth-sesion.mapper';
import { MS_POR_DIA } from './utils/auth-cookies.util';

const META: AuthRequestMeta = {
  ipOrigen: '127.0.0.1',
  userAgent: 'Jest-Test',
};

const ENV_MAP: Record<string, string> = {
  JWT_ACCESS_SECRET: 'secret-de-prueba-con-longitud-suficiente',
  JWT_ACCESS_TTL: '15m',
  JWT_REFRESH_TTL_DAYS: '7',
  JWT_REFRESH_REMEMBER_TTL_DAYS: '30',
  INVITATION_TTL_HOURS: '72',
  PASSWORD_RESET_TTL_MINUTES: '30',
  FRONTEND_URL: 'http://localhost:3001',
  NODE_ENV: 'test',
};

function crearUsuarioRecord(
  passwordHash: string,
  overrides: Partial<UsuarioAuthRecord> = {},
): UsuarioAuthRecord {
  return {
    id: 'user-1',
    nombreCompleto: 'Mtro. Braulio Vicente',
    correo: 'braulio@academicos.udg.mx',
    passwordEncriptada: passwordHash,
    rol: Roles.CONTRALOR,
    estado: EstadoUsuario.ACTIVO,
    tokenVersion: 1,
    intentosFallidos: 0,
    bloqueadoHasta: null,
    fechaBaja: null,
    motivoBaja: null,
    perfilId: 'perfil-1',
    centro: {
      id: 'centro-cucei',
      clave: 'CUCEI',
      nombre: 'CUCEI',
    },
    ...overrides,
  };
}

function crearSesionHttpFixture(
  overrides: Partial<SesionUsuario> = {},
): SesionUsuario {
  return {
    usuario_id: 'user-1',
    correo: 'braulio@academicos.udg.mx',
    nombre_completo: 'Mtro. Braulio Vicente',
    rol: Roles.CONTRALOR,
    centro_id: 'centro-cucei',
    centro_clave: 'CUCEI',
    centro_nombre: 'CUCEI',
    perfil_id: 'perfil-1',
    token_version: 1,
    sesion_id: 'sesion-actual',
    actor: crearActor(Roles.CONTRALOR),
    ...overrides,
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

describe('AuthService', () => {
  let passwordHashValida: string;
  let jwtSignMock: jest.Mock;
  let ejecutarTransaccionMock: jest.Mock;
  let enviarRecuperacionMock: jest.Mock;
  let registrarEventoMock: jest.Mock;

  let buscarUsuarioPorCorreoMock: jest.Mock;
  let buscarUsuarioPorIdMock: jest.Mock;
  let registrarFalloLoginMock: jest.Mock;
  let registrarAccesoExitosoMock: jest.Mock;
  let actualizarPasswordMock: jest.Mock;
  let incrementarTokenVersionMock: jest.Mock;
  let crearUsuarioConPerfilMock: jest.Mock;

  let crearSesionMock: jest.Mock;
  let buscarSesionPorTokenHashMock: jest.Mock;
  let obtenerRecordarDispositivoMock: jest.Mock;
  let marcarReemplazadaCondicionalMock: jest.Mock;
  let revocarSesionPorIdMock: jest.Mock;
  let revocarSesionPorTokenHashMock: jest.Mock;
  let revocarFamiliaMock: jest.Mock;
  let revocarTodasDeUsuarioMock: jest.Mock;

  let invalidarTokensPendientesMock: jest.Mock;
  let crearTokenRecuperacionMock: jest.Mock;
  let buscarTokenRecuperacionMock: jest.Mock;
  let consumirTokenCondicionalMock: jest.Mock;

  let buscarInvitacionMock: jest.Mock;
  let marcarInvitacionAceptadaMock: jest.Mock;

  let service: AuthService;

  beforeAll(async () => {
    passwordHashValida = await bcrypt.hash('Contralor2026!', 4);
  });

  beforeEach(() => {
    jwtSignMock = jest.fn().mockResolvedValue('signed-jwt-token');
    ejecutarTransaccionMock = jest.fn(
      async <T>(trabajo: (tx: TransactionHandle) => Promise<T>): Promise<T> =>
        trabajo({}),
    );
    enviarRecuperacionMock = jest.fn().mockResolvedValue(undefined);
    registrarEventoMock = jest.fn().mockResolvedValue(undefined);

    buscarUsuarioPorCorreoMock = jest.fn();
    buscarUsuarioPorIdMock = jest.fn();
    registrarFalloLoginMock = jest.fn().mockResolvedValue(undefined);
    registrarAccesoExitosoMock = jest.fn().mockResolvedValue(undefined);
    actualizarPasswordMock = jest.fn().mockResolvedValue(2);
    incrementarTokenVersionMock = jest.fn().mockResolvedValue(2);
    crearUsuarioConPerfilMock = jest.fn();

    crearSesionMock = jest.fn().mockResolvedValue({ id: 'sesion-nueva' });
    buscarSesionPorTokenHashMock = jest.fn();
    obtenerRecordarDispositivoMock = jest.fn().mockResolvedValue(false);
    marcarReemplazadaCondicionalMock = jest.fn().mockResolvedValue(true);
    revocarSesionPorIdMock = jest.fn().mockResolvedValue(undefined);
    revocarSesionPorTokenHashMock = jest.fn().mockResolvedValue(undefined);
    revocarFamiliaMock = jest.fn().mockResolvedValue(undefined);
    revocarTodasDeUsuarioMock = jest.fn().mockResolvedValue(undefined);

    invalidarTokensPendientesMock = jest.fn().mockResolvedValue(undefined);
    crearTokenRecuperacionMock = jest.fn().mockResolvedValue(undefined);
    buscarTokenRecuperacionMock = jest.fn();
    consumirTokenCondicionalMock = jest.fn().mockResolvedValue(true);

    buscarInvitacionMock = jest.fn();
    marcarInvitacionAceptadaMock = jest.fn().mockResolvedValue(true);

    const usuarioRepo: IAuthUsuarioRepository = {
      buscarPorCorreo: buscarUsuarioPorCorreoMock,
      buscarPorId: buscarUsuarioPorIdMock,
      registrarFalloLogin: registrarFalloLoginMock,
      registrarAccesoExitoso: registrarAccesoExitosoMock,
      actualizarPasswordIncrementandoVersion: actualizarPasswordMock,
      incrementarTokenVersion: incrementarTokenVersionMock,
      crearUsuarioConPerfil: crearUsuarioConPerfilMock,
    };

    const sesionRepo: ISesionUsuarioRepository = {
      crearSesion: crearSesionMock,
      buscarPorTokenHash: buscarSesionPorTokenHashMock,
      obtenerRecordarDispositivo: obtenerRecordarDispositivoMock,
      marcarReemplazadaCondicional: marcarReemplazadaCondicionalMock,
      revocarSesionPorId: revocarSesionPorIdMock,
      revocarSesionPorTokenHash: revocarSesionPorTokenHashMock,
      revocarFamilia: revocarFamiliaMock,
      revocarTodasDeUsuario: revocarTodasDeUsuarioMock,
    };

    const tokenRecuperacionRepo: ITokenRecuperacionRepository = {
      invalidarPendientesDeUsuario: invalidarTokensPendientesMock,
      crearToken: crearTokenRecuperacionMock,
      buscarPorTokenHash: buscarTokenRecuperacionMock,
      consumirCondicional: consumirTokenCondicionalMock,
    };

    const invitacionRepo: IInvitacionAuthRepository = {
      buscarPorTokenHash: buscarInvitacionMock,
      marcarAceptadaCondicional: marcarInvitacionAceptadaMock,
    };

    const configService = {
      get: jest.fn(
        (clave: string, fallback?: string) => ENV_MAP[clave] ?? fallback,
      ),
    } as unknown as ConfigService;
    const jwtService = { signAsync: jwtSignMock } as unknown as JwtService;
    const unitOfWork: IUnitOfWork = {
      ejecutarTransaccion: ejecutarTransaccionMock,
    };
    const mailPort: IMailPort = {
      enviarInvitacion: jest.fn().mockResolvedValue(undefined),
      enviarRecuperacionPassword: enviarRecuperacionMock,
    };
    const bitacora: IBitacoraSeguridadPort = {
      registrarEvento: registrarEventoMock,
    };

    service = new AuthService(
      configService,
      jwtService,
      unitOfWork,
      mailPort,
      bitacora,
      usuarioRepo,
      sesionRepo,
      tokenRecuperacionRepo,
      invitacionRepo,
      new AuthSesionMapper(),
    );
  });

  it('login exitoso normaliza correo, aplica TTL 30d con recordar_dispositivo y registra LOGIN_EXITOSO', async () => {
    const usuario = crearUsuarioRecord(passwordHashValida);
    buscarUsuarioPorCorreoMock.mockResolvedValueOnce(usuario);

    const resultado = await service.login(
      {
        correo: '  BRAULIO@Academicos.UDG.MX ',
        password: 'Contralor2026!',
        recordar_dispositivo: true,
      },
      META,
    );

    expect(buscarUsuarioPorCorreoMock).toHaveBeenCalledWith(
      'braulio@academicos.udg.mx',
    );
    expect(resultado.cookies.refreshMaxAgeMs).toBe(30 * MS_POR_DIA);
    expect(resultado.response.usuario.correo).toBe('braulio@academicos.udg.mx');
    expect(registrarAccesoExitosoMock).toHaveBeenCalledTimes(1);
    expect(crearSesionMock).toHaveBeenCalledTimes(1);
    expect(registrarEventoMock).toHaveBeenCalledWith(
      expect.objectContaining({ evento: TipoEventoSeguridad.LOGIN_EXITOSO }),
      expect.anything(),
    );
  });

  it('login en el 5.º fallo confirma bloqueo y emite CUENTA_BLOQUEADA antes de lanzar 401; el 6.º lanza 429', async () => {
    const usuarioCon4Fallos = crearUsuarioRecord(passwordHashValida, {
      intentosFallidos: 4,
      bloqueadoHasta: null,
    });
    buscarUsuarioPorCorreoMock.mockResolvedValueOnce(usuarioCon4Fallos);
    buscarUsuarioPorIdMock.mockResolvedValueOnce(usuarioCon4Fallos);

    await esperarCodigo(
      service.login(
        { correo: 'braulio@academicos.udg.mx', password: 'WrongPassword!' },
        META,
      ),
      CodigoDeViolacion.CREDENCIALES_INVALIDAS,
    );

    expect(registrarFalloLoginMock).toHaveBeenCalledWith(
      'user-1',
      5,
      expect.any(Date),
      expect.anything(),
    );
    expect(registrarEventoMock).toHaveBeenCalledWith(
      expect.objectContaining({ evento: TipoEventoSeguridad.CUENTA_BLOQUEADA }),
      expect.anything(),
    );

    const bloqueadoHasta = new Date(Date.now() + 10 * 60_000);
    buscarUsuarioPorCorreoMock.mockResolvedValueOnce(
      crearUsuarioRecord(passwordHashValida, {
        intentosFallidos: 5,
        bloqueadoHasta,
      }),
    );

    const error429 = await esperarCodigo(
      service.login(
        { correo: 'braulio@academicos.udg.mx', password: 'Contralor2026!' },
        META,
      ),
      CodigoDeViolacion.CUENTA_BLOQUEADA_TEMPORALMENTE,
    );
    expect(error429.detalles).toMatchObject({
      bloqueado_hasta: bloqueadoHasta.toISOString(),
    });
  });

  it('login con bloqueo expirado reinicia el contador de fallos a 1', async () => {
    const usuarioBloqueoExpirado = crearUsuarioRecord(passwordHashValida, {
      intentosFallidos: 5,
      bloqueadoHasta: new Date(Date.now() - 1_000),
    });
    buscarUsuarioPorCorreoMock.mockResolvedValueOnce(usuarioBloqueoExpirado);
    buscarUsuarioPorIdMock.mockResolvedValueOnce(usuarioBloqueoExpirado);

    await esperarCodigo(
      service.login(
        { correo: 'braulio@academicos.udg.mx', password: 'WrongPassword!' },
        META,
      ),
      CodigoDeViolacion.CREDENCIALES_INVALIDAS,
    );

    expect(registrarFalloLoginMock).toHaveBeenCalledWith(
      'user-1',
      1,
      null,
      expect.anything(),
    );
  });

  it('login devuelve CUENTA_INACTIVA solo después de validar la contraseña', async () => {
    const usuarioInactivo = crearUsuarioRecord(passwordHashValida, {
      estado: EstadoUsuario.INACTIVO,
    });
    buscarUsuarioPorCorreoMock.mockResolvedValueOnce(usuarioInactivo);
    buscarUsuarioPorIdMock.mockResolvedValueOnce(usuarioInactivo);

    await esperarCodigo(
      service.login(
        { correo: 'braulio@academicos.udg.mx', password: 'WrongPassword!' },
        META,
      ),
      CodigoDeViolacion.CREDENCIALES_INVALIDAS,
    );

    buscarUsuarioPorCorreoMock.mockResolvedValueOnce(usuarioInactivo);
    await esperarCodigo(
      service.login(
        { correo: 'braulio@academicos.udg.mx', password: 'Contralor2026!' },
        META,
      ),
      CodigoDeViolacion.CUENTA_INACTIVA,
    );
  });

  it('refresh detecta reuso, confirma revocación familiar + REFRESH_REUSO_DETECTADO y luego lanza SESION_REVOCADA', async () => {
    buscarSesionPorTokenHashMock.mockResolvedValueOnce({
      id: 'sesion-vieja',
      usuarioId: 'user-1',
      familiaId: 'familia-1',
      tokenHash: 'hash',
      recordarDispositivo: false,
      expiraEn: new Date(Date.now() + 3_600_000),
      revocadoEn: new Date(),
      reemplazadoPorId: 'sesion-siguiente',
      usuario: crearUsuarioRecord(passwordHashValida),
    });

    await esperarCodigo(
      service.refresh('token-refresh-reusado', META),
      CodigoDeViolacion.SESION_REVOCADA,
    );

    expect(revocarFamiliaMock).toHaveBeenCalledWith(
      'familia-1',
      expect.any(Date),
      expect.anything(),
    );
    expect(registrarEventoMock).toHaveBeenCalledWith(
      expect.objectContaining({
        evento: TipoEventoSeguridad.REFRESH_REUSO_DETECTADO,
      }),
      expect.anything(),
    );
  });

  it('refresh rota exitosamente preservando familiaId y recordarDispositivo', async () => {
    buscarSesionPorTokenHashMock.mockResolvedValueOnce({
      id: 'sesion-1',
      usuarioId: 'user-1',
      familiaId: 'familia-abc',
      tokenHash: 'hash',
      recordarDispositivo: true,
      expiraEn: new Date(Date.now() + 3_600_000),
      revocadoEn: null,
      reemplazadoPorId: null,
      usuario: crearUsuarioRecord(passwordHashValida),
    });

    const resultado = await service.refresh('token-valido', META);

    expect(marcarReemplazadaCondicionalMock).toHaveBeenCalledTimes(1);
    expect(crearSesionMock).toHaveBeenCalledWith(
      expect.objectContaining({
        familiaId: 'familia-abc',
        recordarDispositivo: true,
      }),
      expect.anything(),
    );
    expect(resultado.cookies.refreshMaxAgeMs).toBe(30 * MS_POR_DIA);
  });

  it('logout revoca solo la sesión actual y logoutAll incrementa token_version y revoca todas', async () => {
    const sesion = crearSesionHttpFixture();

    await service.logout(sesion, null, META);
    expect(revocarSesionPorIdMock).toHaveBeenCalledWith(
      'sesion-actual',
      'user-1',
      expect.any(Date),
      expect.anything(),
    );
    expect(incrementarTokenVersionMock).not.toHaveBeenCalled();

    await service.logoutAll(sesion, META);
    expect(incrementarTokenVersionMock).toHaveBeenCalledWith(
      'user-1',
      expect.anything(),
    );
    expect(revocarTodasDeUsuarioMock).toHaveBeenCalledWith(
      'user-1',
      expect.any(Date),
      expect.anything(),
    );
  });

  it('cambiarPassword valida contraseña actual, política PASSWORD_DEBIL y re-emite cookies nuevas', async () => {
    const sesion = crearSesionHttpFixture();
    buscarUsuarioPorIdMock.mockResolvedValueOnce(
      crearUsuarioRecord(passwordHashValida),
    );

    await esperarCodigo(
      service.cambiarPassword(
        sesion,
        {
          password_actual: 'Incorrecta123!',
          nueva_password: 'NuevaPassword2026!',
        },
        META,
      ),
      CodigoDeViolacion.CREDENCIALES_INVALIDAS,
    );

    buscarUsuarioPorIdMock.mockResolvedValueOnce(
      crearUsuarioRecord(passwordHashValida),
    );
    await esperarCodigo(
      service.cambiarPassword(
        sesion,
        {
          password_actual: 'Contralor2026!',
          nueva_password: 'corta',
        },
        META,
      ),
      CodigoDeViolacion.PASSWORD_DEBIL,
    );

    buscarUsuarioPorIdMock.mockResolvedValueOnce(
      crearUsuarioRecord(passwordHashValida),
    );
    const ok = await service.cambiarPassword(
      sesion,
      {
        password_actual: 'Contralor2026!',
        nueva_password: 'NuevaPassword2026!',
      },
      META,
    );

    expect(ok.cookies.accessToken).toBe('signed-jwt-token');
    expect(actualizarPasswordMock).toHaveBeenCalledTimes(1);
    expect(revocarTodasDeUsuarioMock).toHaveBeenCalledTimes(1);
    expect(crearSesionMock).toHaveBeenCalledTimes(1);
  });

  it('solicitarRecuperacion responde genérico sin enviar correo para usuarios inexistentes o inactivos', async () => {
    buscarUsuarioPorCorreoMock.mockResolvedValueOnce(null);
    const r1 = await service.solicitarRecuperacion(
      { correo: 'nadie@academicos.udg.mx' },
      META,
    );

    buscarUsuarioPorCorreoMock.mockResolvedValueOnce(
      crearUsuarioRecord(passwordHashValida, {
        estado: EstadoUsuario.INACTIVO,
      }),
    );
    const r2 = await service.solicitarRecuperacion(
      { correo: 'braulio@academicos.udg.mx' },
      META,
    );

    expect(r1.mensaje).toBe(r2.mensaje);
    expect(crearTokenRecuperacionMock).not.toHaveBeenCalled();
    expect(enviarRecuperacionMock).not.toHaveBeenCalled();
  });

  it('validarTokenRecuperacion y restablecerPassword consumen el token una sola vez y limpian bloqueo', async () => {
    buscarTokenRecuperacionMock.mockResolvedValueOnce({
      id: 'tok-1',
      usuarioId: 'user-1',
      tokenHash: 'hash',
      expiraEn: new Date(Date.now() + 60_000),
      usadoEn: null,
      usuario: crearUsuarioRecord(passwordHashValida),
    });

    await expect(
      service.validarTokenRecuperacion('token-corto'),
    ).resolves.toEqual({
      valido: true,
    });

    buscarTokenRecuperacionMock.mockResolvedValueOnce({
      id: 'tok-1',
      usuarioId: 'user-1',
      tokenHash: 'hash',
      expiraEn: new Date(Date.now() + 60_000),
      usadoEn: null,
      usuario: crearUsuarioRecord(passwordHashValida),
    });

    await service.restablecerPassword(
      { token: 'token-valido', nueva_password: 'NuevaPassword2026!' },
      META,
    );

    expect(consumirTokenCondicionalMock).toHaveBeenCalledTimes(1);
    expect(actualizarPasswordMock).toHaveBeenCalledWith(
      'user-1',
      expect.any(String),
      true,
      expect.anything(),
    );
    expect(revocarTodasDeUsuarioMock).toHaveBeenCalledTimes(1);
  });

  it('aceptarInvitacion mapea carrera P2002 sobre centro_id a 409 CENTRO_CON_CONTRALOR_ACTIVO', async () => {
    const invitacionRecord: InvitacionAuthRecord = {
      entity: new InvitacionEntity(
        'inv-1',
        'nueva@academicos.udg.mx',
        'Mtra. Laura Méndez',
        Roles.CONTRALOR,
        'centro-cucea',
        EstadoInvitacion.PENDIENTE,
        'hash-inv',
        new Date(Date.now() + 3_600_000),
        'jefa-1',
      ),
      centro: { id: 'centro-cucea', clave: 'CUCEA', nombre: 'CUCEA' },
      centroActivo: true,
      contralorActivoUsuarioId: null,
      contralorActivoNombre: null,
    };

    buscarInvitacionMock.mockResolvedValueOnce(invitacionRecord);
    buscarUsuarioPorCorreoMock.mockResolvedValueOnce(null);
    crearUsuarioConPerfilMock.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: '7.8.0',
        meta: { target: ['centro_id'] },
      }),
    );
    buscarInvitacionMock.mockResolvedValueOnce({
      ...invitacionRecord,
      contralorActivoUsuarioId: 'otro-contralor',
      contralorActivoNombre: 'Mtro. Sergio Delgado',
    });
    buscarUsuarioPorCorreoMock.mockResolvedValueOnce(null);

    const error = await esperarCodigo(
      service.aceptarInvitacion(
        { token: 'token-inv', password: 'NuevaPassword2026!' },
        'refresh-previo',
        META,
      ),
      CodigoDeViolacion.CENTRO_CON_CONTRALOR_ACTIVO,
    );

    expect(error.detalles).toMatchObject({
      centro_id: 'centro-cucea',
      centro_clave: 'CUCEA',
      contralor_actual_nombre: 'Mtro. Sergio Delgado',
    });
  });

  it('aceptarInvitacion crea usuario, marca invitación aceptada y revoca refresh previo', async () => {
    const invitacionRecord: InvitacionAuthRecord = {
      entity: new InvitacionEntity(
        'inv-2',
        'nueva@academicos.udg.mx',
        'Mtra. Laura Méndez',
        Roles.CONTRALOR,
        'centro-cucea',
        EstadoInvitacion.PENDIENTE,
        'hash-inv',
        new Date(Date.now() + 3_600_000),
        'jefa-1',
      ),
      centro: { id: 'centro-cucea', clave: 'CUCEA', nombre: 'CUCEA' },
      centroActivo: true,
      contralorActivoUsuarioId: null,
      contralorActivoNombre: null,
    };

    const usuarioNuevo = crearUsuarioRecord(passwordHashValida, {
      id: 'user-nuevo',
      correo: 'nueva@academicos.udg.mx',
      nombreCompleto: 'Mtra. Laura Méndez',
      centro: { id: 'centro-cucea', clave: 'CUCEA', nombre: 'CUCEA' },
    });

    buscarInvitacionMock.mockResolvedValueOnce(invitacionRecord);
    buscarUsuarioPorCorreoMock.mockResolvedValueOnce(null);
    crearUsuarioConPerfilMock.mockResolvedValueOnce(usuarioNuevo);

    const resultado = await service.aceptarInvitacion(
      { token: 'token-inv', password: 'NuevaPassword2026!' },
      'refresh-previo',
      META,
    );

    expect(marcarInvitacionAceptadaMock).toHaveBeenCalledTimes(1);
    expect(revocarSesionPorTokenHashMock).toHaveBeenCalledTimes(1);
    expect(crearSesionMock).toHaveBeenCalledTimes(1);
    expect(registrarEventoMock).toHaveBeenCalledWith(
      expect.objectContaining({
        evento: TipoEventoSeguridad.INVITACION_ACEPTADA,
      }),
      expect.anything(),
    );
    expect(resultado.response.usuario.id).toBe('user-nuevo');
  });
});
