import { BITACORA_SEGURIDAD_TOKEN } from '@core/interfaces/bitacora/bitacora-seguridad-port.interface';
import type { IBitacoraSeguridadPort } from '@core/interfaces/bitacora/bitacora-seguridad-port.interface';
import { TipoEventoSeguridad } from '@core/interfaces/bitacora/tipo-evento-seguridad.enum';
import { MAIL_PORT_TOKEN } from '@core/interfaces/mail/mail-port.interface';
import type { IMailPort } from '@core/interfaces/mail/mail-port.interface';
import { SesionUsuario } from '@core/interfaces/sesion-usuario.interface';
import { UNIT_OF_WORK_TOKEN } from '@core/interfaces/unit-of-work.interface';
import type { IUnitOfWork } from '@core/interfaces/unit-of-work.interface';
import {
  calcularEstadoBloqueo,
  generarTokenSeguro,
  hashearTokenSha256,
  normalizarCorreo,
  validarPoliticaPassword,
  verificarCuentaNoBloqueada,
} from '@domain/auth/politica-credenciales.util';
import { CodigoDeViolacion } from '@domain/codigos/codigo-violado.enum';
import { ReglaNegocioException } from '@domain/excepciones/regla-negocio.exception';
import { EstadoUsuario } from '@domain/personal/estado-usuario.enum';
import { GestionPersonalDomainService } from '@domain/personal/gestion-personal.domain-service';
import { Roles } from '@domain/roles/roles.enum';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'node:crypto';
import { AceptarInvitacionRequestDto } from './dto/request/aceptar-invitacion.request.dto';
import { AuthLoginRequestDto } from './dto/request/auth-login.request.dto';
import { CambiarPasswordRequestDto } from './dto/request/cambiar-password.request.dto';
import { RecuperarPasswordRequestDto } from './dto/request/recuperar-password.request.dto';
import { RestablecerPasswordRequestDto } from './dto/request/restablecer-password.request.dto';
import { AuthSessionResponseDto } from './dto/response/auth-session.response.dto';
import { MensajeOperacionResponseDto } from './dto/response/mensaje-operacion.response.dto';
import { ValidarInvitacionResponseDto } from './dto/response/validar-invitacion.response.dto';
import { ValidarTokenRecuperacionResponseDto } from './dto/response/validar-token-recuperacion.response.dto';
import { AccessTokenPayload } from './interfaces/access-token-payload.interface';
import { AuthConfig } from './interfaces/auth-config.interface';
import { AuthRequestMeta } from './interfaces/auth-request-meta.interface';
import { AuthSessionResult } from './interfaces/auth-session-result.interface';
import { AUTH_USUARIO_REPOSITORY_TOKEN } from './interfaces/auth-usuario-repository.interface';
import type { IAuthUsuarioRepository } from './interfaces/auth-usuario-repository.interface';
import { INVITACION_AUTH_REPOSITORY_TOKEN } from './interfaces/invitacion-auth-repository.interface';
import type { IInvitacionAuthRepository } from './interfaces/invitacion-auth-repository.interface';
import { InvitacionAuthRecord } from './interfaces/invitacion-auth-record.interface';
import { ResultadoLoginTransaccion } from './interfaces/resultado-login.interface';
import { ResultadoRefreshTransaccion } from './interfaces/resultado-refresh.interface';
import { SESION_USUARIO_REPOSITORY_TOKEN } from './interfaces/sesion-usuario-repository.interface';
import type { ISesionUsuarioRepository } from './interfaces/sesion-usuario-repository.interface';
import { TOKEN_RECUPERACION_REPOSITORY_TOKEN } from './interfaces/token-recuperacion-repository.interface';
import type { ITokenRecuperacionRepository } from './interfaces/token-recuperacion-repository.interface';
import { UsuarioAuthRecord } from './interfaces/usuario-auth-record.interface';
import { AuthSesionMapper } from './mappers/auth-sesion.mapper';
import {
  cargarAuthConfig,
  MS_POR_DIA,
  MS_POR_MINUTO,
} from './utils/auth-cookies.util';

const BCRYPT_COST = 12;

const MENSAJE_CREDENCIALES_INVALIDAS = 'Correo o contraseña incorrectos.';
const MENSAJE_CUENTA_INACTIVA =
  'Tu cuenta se encuentra inhabilitada. Contacta a la Jefatura de Auditoría.';
const MENSAJE_SESION_REVOCADA =
  'Tu sesión ha expirado o fue revocada. Inicia sesión nuevamente.';
const MENSAJE_TOKEN_INVALIDO =
  'El enlace es inválido, ha expirado o ya fue utilizado.';
const MENSAJE_RECUPERACION_GENERICO =
  'Si el correo ingresado corresponde a una cuenta activa, recibirás un enlace temporal para restablecer tu contraseña.';

function extraerPistasUniquePrisma(
  error: Prisma.PrismaClientKnownRequestError,
): string {
  const fragmentos: string[] = [error.message];
  const meta = error.meta;

  if (meta && typeof meta === 'object') {
    const record: Record<string, unknown> = meta;
    const target = record.target;
    if (Array.isArray(target)) {
      fragmentos.push(target.map((item) => String(item)).join(','));
    } else if (typeof target === 'string') {
      fragmentos.push(target);
    }

    const driverError = record.driverAdapterError;
    if (driverError && typeof driverError === 'object') {
      const causa = (driverError as Record<string, unknown>).cause;
      if (causa && typeof causa === 'object') {
        const constraint = (causa as Record<string, unknown>).constraint;
        if (constraint && typeof constraint === 'object') {
          const fields = (constraint as Record<string, unknown>).fields;
          if (Array.isArray(fields)) {
            fragmentos.push(fields.map((item) => String(item)).join(','));
          }
        }
      }
    }
  }

  return fragmentos.join(' ').toLowerCase();
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly authConfig: AuthConfig;
  private dummyHashPromise: Promise<string> | null = null;

  constructor(
    configService: ConfigService,
    private readonly jwtService: JwtService,
    @Inject(UNIT_OF_WORK_TOKEN)
    private readonly unitOfWork: IUnitOfWork,
    @Inject(MAIL_PORT_TOKEN)
    private readonly mailPort: IMailPort,
    @Inject(BITACORA_SEGURIDAD_TOKEN)
    private readonly bitacora: IBitacoraSeguridadPort,
    @Inject(AUTH_USUARIO_REPOSITORY_TOKEN)
    private readonly usuarioRepo: IAuthUsuarioRepository,
    @Inject(SESION_USUARIO_REPOSITORY_TOKEN)
    private readonly sesionRepo: ISesionUsuarioRepository,
    @Inject(TOKEN_RECUPERACION_REPOSITORY_TOKEN)
    private readonly tokenRecuperacionRepo: ITokenRecuperacionRepository,
    @Inject(INVITACION_AUTH_REPOSITORY_TOKEN)
    private readonly invitacionRepo: IInvitacionAuthRepository,
    private readonly mapper: AuthSesionMapper,
  ) {
    this.authConfig = cargarAuthConfig(configService);
  }

  getAccessMaxAgeMs(): number {
    return this.authConfig.jwtAccessMaxAgeMs;
  }

  isProduction(): boolean {
    return this.authConfig.isProduction;
  }

  private obtenerDummyHash(): Promise<string> {
    if (!this.dummyHashPromise) {
      this.dummyHashPromise = bcrypt.hash(
        'silverback-timing-shield-no-login',
        BCRYPT_COST,
      );
    }

    return this.dummyHashPromise;
  }

  private calcularRefreshMaxAgeMs(recordarDispositivo: boolean): number {
    const dias = recordarDispositivo
      ? this.authConfig.refreshRememberTtlDays
      : this.authConfig.refreshTtlDays;
    return dias * MS_POR_DIA;
  }

  private async firmarAccessToken(
    usuario: Pick<UsuarioAuthRecord, 'id' | 'rol'>,
    tokenVersion: number,
    sesionId: string,
  ): Promise<string> {
    const payload: AccessTokenPayload = {
      sub: usuario.id,
      rol: usuario.rol,
      tv: tokenVersion,
      sid: sesionId,
    };

    return this.jwtService.signAsync(payload, {
      secret: this.authConfig.jwtAccessSecret,
      expiresIn: this.authConfig.jwtAccessExpiresInSeconds,
    });
  }

  private lanzarConflictoCorreoExistente(usuario: UsuarioAuthRecord): never {
    if (usuario.estado === EstadoUsuario.INACTIVO) {
      throw new ReglaNegocioException(
        'Ya existe una cuenta inhabilitada con este correo. Usa la opción Reactivar para conservar su historial.',
        CodigoDeViolacion.USUARIO_EXISTENTE_INACTIVO,
        {
          usuario_id: usuario.id,
          nombre_completo: usuario.nombreCompleto,
          rol: usuario.rol,
          fecha_baja: usuario.fechaBaja
            ? usuario.fechaBaja.toISOString()
            : null,
          motivo_baja: usuario.motivoBaja,
        },
      );
    }

    throw new ReglaNegocioException(
      'El correo ya pertenece a un usuario activo en SIMA.',
      CodigoDeViolacion.CORREO_YA_REGISTRADO,
    );
  }

  private validarCentroParaInvitacion(record: InvitacionAuthRecord): void {
    const rol = record.entity.getRol();
    if (rol !== Roles.CONTRALOR || !record.centro) {
      return;
    }

    GestionPersonalDomainService.validarCentroDisponibleParaContralor({
      centroId: record.centro.id,
      clave: record.centro.clave,
      activo: record.centroActivo ?? true,
      enJurisdiccionActor: true,
      contralorActivoUsuarioId: record.contralorActivoUsuarioId,
      contralorActivoNombre: record.contralorActivoNombre,
    });
  }

  async login(
    dto: AuthLoginRequestDto,
    meta: AuthRequestMeta,
  ): Promise<AuthSessionResult> {
    const ahora = new Date();
    const correo = normalizarCorreo(dto.correo);
    const recordarDispositivo = dto.recordar_dispositivo === true;

    const usuario = await this.usuarioRepo.buscarPorCorreo(correo);

    if (!usuario) {
      await bcrypt.compare(dto.password, await this.obtenerDummyHash());
      await this.bitacora.registrarEvento({
        evento: TipoEventoSeguridad.LOGIN_FALLIDO,
        actorUsuarioId: null,
        objetivoUsuarioId: null,
        ipOrigen: meta.ipOrigen,
        userAgent: meta.userAgent,
        detalles: { motivo: 'USUARIO_NO_ENCONTRADO' },
      });

      throw new ReglaNegocioException(
        MENSAJE_CREDENCIALES_INVALIDAS,
        CodigoDeViolacion.CREDENCIALES_INVALIDAS,
      );
    }

    verificarCuentaNoBloqueada(usuario.bloqueadoHasta, ahora);

    const passwordValida = await bcrypt.compare(
      dto.password,
      usuario.passwordEncriptada,
    );

    if (!passwordValida) {
      const resultadoFallo =
        await this.unitOfWork.ejecutarTransaccion<ResultadoLoginTransaccion>(
          async (tx) => {
            const actual = await this.usuarioRepo.buscarPorId(usuario.id, tx);
            if (!actual) {
              return { tipo: 'CREDENCIALES_INVALIDAS' };
            }

            const bloqueoExpirado =
              actual.bloqueadoHasta !== null &&
              actual.bloqueadoHasta.getTime() <= ahora.getTime();
            const nuevosIntentos =
              (bloqueoExpirado ? 0 : actual.intentosFallidos) + 1;
            const estadoBloqueo = calcularEstadoBloqueo(nuevosIntentos, ahora);

            await this.usuarioRepo.registrarFalloLogin(
              actual.id,
              estadoBloqueo.intentosFallidos,
              estadoBloqueo.bloqueadoHasta,
              tx,
            );

            await this.bitacora.registrarEvento(
              {
                evento: TipoEventoSeguridad.LOGIN_FALLIDO,
                actorUsuarioId: null,
                objetivoUsuarioId: actual.id,
                centroId: actual.centro?.id ?? null,
                ipOrigen: meta.ipOrigen,
                userAgent: meta.userAgent,
                detalles: { intentos_fallidos: estadoBloqueo.intentosFallidos },
              },
              tx,
            );

            if (estadoBloqueo.bloqueado && estadoBloqueo.bloqueadoHasta) {
              await this.bitacora.registrarEvento(
                {
                  evento: TipoEventoSeguridad.CUENTA_BLOQUEADA,
                  actorUsuarioId: null,
                  objetivoUsuarioId: actual.id,
                  centroId: actual.centro?.id ?? null,
                  ipOrigen: meta.ipOrigen,
                  userAgent: meta.userAgent,
                  detalles: {
                    intentos_fallidos: estadoBloqueo.intentosFallidos,
                    bloqueado_hasta: estadoBloqueo.bloqueadoHasta.toISOString(),
                  },
                },
                tx,
              );
            }

            return { tipo: 'CREDENCIALES_INVALIDAS' };
          },
        );

      if (resultadoFallo.tipo === 'CREDENCIALES_INVALIDAS') {
        throw new ReglaNegocioException(
          MENSAJE_CREDENCIALES_INVALIDAS,
          CodigoDeViolacion.CREDENCIALES_INVALIDAS,
        );
      }
    }

    if (usuario.estado !== EstadoUsuario.ACTIVO) {
      throw new ReglaNegocioException(
        MENSAJE_CUENTA_INACTIVA,
        CodigoDeViolacion.CUENTA_INACTIVA,
      );
    }

    const refreshTokenRaw = generarTokenSeguro();
    const refreshTokenHash = hashearTokenSha256(refreshTokenRaw);
    const refreshMaxAgeMs = this.calcularRefreshMaxAgeMs(recordarDispositivo);
    const expiraEn = new Date(ahora.getTime() + refreshMaxAgeMs);
    const familiaId = randomUUID();
    const sesionId = randomUUID();

    await this.unitOfWork.ejecutarTransaccion(async (tx) => {
      await this.usuarioRepo.registrarAccesoExitoso(usuario.id, ahora, tx);
      await this.sesionRepo.crearSesion(
        {
          id: sesionId,
          usuarioId: usuario.id,
          familiaId,
          tokenHash: refreshTokenHash,
          recordarDispositivo,
          userAgent: meta.userAgent,
          ipOrigen: meta.ipOrigen,
          expiraEn,
        },
        tx,
      );
      await this.bitacora.registrarEvento(
        {
          evento: TipoEventoSeguridad.LOGIN_EXITOSO,
          actorUsuarioId: usuario.id,
          objetivoUsuarioId: usuario.id,
          centroId: usuario.centro?.id ?? null,
          ipOrigen: meta.ipOrigen,
          userAgent: meta.userAgent,
          detalles: {
            recordar_dispositivo: recordarDispositivo,
            sesion_id: sesionId,
          },
        },
        tx,
      );
    });

    const accessToken = await this.firmarAccessToken(
      usuario,
      usuario.tokenVersion,
      sesionId,
    );

    return {
      response: this.mapper.toSessionResponseFromRecord(usuario),
      cookies: {
        accessToken,
        refreshToken: refreshTokenRaw,
        refreshMaxAgeMs,
      },
    };
  }

  obtenerSesionActual(sesion: SesionUsuario): AuthSessionResponseDto {
    return this.mapper.toSessionResponseFromSesion(sesion);
  }

  async refresh(
    refreshTokenRaw: string | null,
    meta: AuthRequestMeta,
  ): Promise<AuthSessionResult> {
    if (!refreshTokenRaw) {
      throw new ReglaNegocioException(
        MENSAJE_TOKEN_INVALIDO,
        CodigoDeViolacion.TOKEN_INVALIDO_O_EXPIRADO,
      );
    }

    const ahora = new Date();
    const tokenHash = hashearTokenSha256(refreshTokenRaw);

    const resultado =
      await this.unitOfWork.ejecutarTransaccion<ResultadoRefreshTransaccion>(
        async (tx) => {
          const sesion = await this.sesionRepo.buscarPorTokenHash(
            tokenHash,
            tx,
          );
          if (!sesion) {
            return { tipo: 'EXPIRADA' };
          }

          if (sesion.reemplazadoPorId !== null) {
            await this.sesionRepo.revocarFamilia(sesion.familiaId, ahora, tx);
            await this.bitacora.registrarEvento(
              {
                evento: TipoEventoSeguridad.REFRESH_REUSO_DETECTADO,
                actorUsuarioId: sesion.usuarioId,
                objetivoUsuarioId: sesion.usuarioId,
                centroId: sesion.usuario.centro?.id ?? null,
                ipOrigen: meta.ipOrigen,
                userAgent: meta.userAgent,
                detalles: {
                  familia_id: sesion.familiaId,
                  sesion_comprometida_id: sesion.id,
                },
              },
              tx,
            );
            return { tipo: 'REUSO_DETECTADO' };
          }

          if (sesion.revocadoEn !== null) {
            return { tipo: 'REVOCADA' };
          }

          if (sesion.expiraEn.getTime() <= ahora.getTime()) {
            return { tipo: 'EXPIRADA' };
          }

          if (sesion.usuario.estado !== EstadoUsuario.ACTIVO) {
            await this.sesionRepo.revocarSesionPorId(
              sesion.id,
              sesion.usuarioId,
              ahora,
              tx,
            );
            return { tipo: 'CUENTA_INACTIVA' };
          }

          const nuevaSesionId = randomUUID();
          const reemplazoExitoso =
            await this.sesionRepo.marcarReemplazadaCondicional(
              sesion.id,
              nuevaSesionId,
              ahora,
              tx,
            );

          if (!reemplazoExitoso) {
            await this.sesionRepo.revocarFamilia(sesion.familiaId, ahora, tx);
            await this.bitacora.registrarEvento(
              {
                evento: TipoEventoSeguridad.REFRESH_REUSO_DETECTADO,
                actorUsuarioId: sesion.usuarioId,
                objetivoUsuarioId: sesion.usuarioId,
                centroId: sesion.usuario.centro?.id ?? null,
                ipOrigen: meta.ipOrigen,
                userAgent: meta.userAgent,
                detalles: {
                  familia_id: sesion.familiaId,
                  sesion_comprometida_id: sesion.id,
                  motivo: 'CARRERA_CONCURRENTE',
                },
              },
              tx,
            );
            return { tipo: 'REUSO_DETECTADO' };
          }

          const nuevoRefreshRaw = generarTokenSeguro();
          const nuevoRefreshHash = hashearTokenSha256(nuevoRefreshRaw);
          const refreshMaxAgeMs = this.calcularRefreshMaxAgeMs(
            sesion.recordarDispositivo,
          );
          const nuevaExpiraEn = new Date(ahora.getTime() + refreshMaxAgeMs);

          await this.sesionRepo.crearSesion(
            {
              id: nuevaSesionId,
              usuarioId: sesion.usuarioId,
              familiaId: sesion.familiaId,
              tokenHash: nuevoRefreshHash,
              recordarDispositivo: sesion.recordarDispositivo,
              userAgent: meta.userAgent,
              ipOrigen: meta.ipOrigen,
              expiraEn: nuevaExpiraEn,
            },
            tx,
          );

          const accessToken = await this.firmarAccessToken(
            sesion.usuario,
            sesion.usuario.tokenVersion,
            nuevaSesionId,
          );

          return {
            tipo: 'OK',
            response: this.mapper.toSessionResponseFromRecord(sesion.usuario),
            cookies: {
              accessToken,
              refreshToken: nuevoRefreshRaw,
              refreshMaxAgeMs,
            },
          };
        },
      );

    if (resultado.tipo === 'REUSO_DETECTADO' || resultado.tipo === 'REVOCADA') {
      throw new ReglaNegocioException(
        MENSAJE_SESION_REVOCADA,
        CodigoDeViolacion.SESION_REVOCADA,
      );
    }

    if (resultado.tipo === 'CUENTA_INACTIVA') {
      throw new ReglaNegocioException(
        MENSAJE_CUENTA_INACTIVA,
        CodigoDeViolacion.CUENTA_INACTIVA,
      );
    }

    if (resultado.tipo === 'EXPIRADA') {
      throw new ReglaNegocioException(
        MENSAJE_TOKEN_INVALIDO,
        CodigoDeViolacion.TOKEN_INVALIDO_O_EXPIRADO,
      );
    }

    return {
      response: resultado.response,
      cookies: resultado.cookies,
    };
  }

  async logout(
    sesion: SesionUsuario,
    refreshTokenRaw: string | null,
    meta: AuthRequestMeta,
  ): Promise<MensajeOperacionResponseDto> {
    const ahora = new Date();

    await this.unitOfWork.ejecutarTransaccion(async (tx) => {
      if (sesion.sesion_id) {
        await this.sesionRepo.revocarSesionPorId(
          sesion.sesion_id,
          sesion.usuario_id,
          ahora,
          tx,
        );
      } else if (refreshTokenRaw) {
        await this.sesionRepo.revocarSesionPorTokenHash(
          hashearTokenSha256(refreshTokenRaw),
          ahora,
          tx,
        );
      }

      await this.bitacora.registrarEvento(
        {
          evento: TipoEventoSeguridad.LOGOUT,
          actorUsuarioId: sesion.usuario_id,
          objetivoUsuarioId: sesion.usuario_id,
          centroId: sesion.centro_id,
          ipOrigen: meta.ipOrigen,
          userAgent: meta.userAgent,
          detalles: { sesion_id: sesion.sesion_id },
        },
        tx,
      );
    });

    return { mensaje: 'Sesión cerrada correctamente.' };
  }

  async logoutAll(
    sesion: SesionUsuario,
    meta: AuthRequestMeta,
  ): Promise<MensajeOperacionResponseDto> {
    const ahora = new Date();

    await this.unitOfWork.ejecutarTransaccion(async (tx) => {
      await this.usuarioRepo.incrementarTokenVersion(sesion.usuario_id, tx);
      await this.sesionRepo.revocarTodasDeUsuario(sesion.usuario_id, ahora, tx);
      await this.bitacora.registrarEvento(
        {
          evento: TipoEventoSeguridad.LOGOUT_GLOBAL,
          actorUsuarioId: sesion.usuario_id,
          objetivoUsuarioId: sesion.usuario_id,
          centroId: sesion.centro_id,
          ipOrigen: meta.ipOrigen,
          userAgent: meta.userAgent,
        },
        tx,
      );
    });

    return { mensaje: 'Todas tus sesiones activas han sido cerradas.' };
  }

  async cambiarPassword(
    sesion: SesionUsuario,
    dto: CambiarPasswordRequestDto,
    meta: AuthRequestMeta,
  ): Promise<{
    response: MensajeOperacionResponseDto;
    cookies: AuthSessionResult['cookies'];
  }> {
    const usuario = await this.usuarioRepo.buscarPorId(sesion.usuario_id);
    if (!usuario) {
      throw new ReglaNegocioException(
        MENSAJE_SESION_REVOCADA,
        CodigoDeViolacion.SESION_REVOCADA,
      );
    }

    const actualValida = await bcrypt.compare(
      dto.password_actual,
      usuario.passwordEncriptada,
    );
    if (!actualValida) {
      throw new ReglaNegocioException(
        'La contraseña actual es incorrecta.',
        CodigoDeViolacion.CREDENCIALES_INVALIDAS,
      );
    }

    validarPoliticaPassword(dto.nueva_password, dto.password_actual);

    const ahora = new Date();
    const nuevaHash = await bcrypt.hash(dto.nueva_password, BCRYPT_COST);
    const recordarDispositivo = sesion.sesion_id
      ? await this.sesionRepo.obtenerRecordarDispositivo(sesion.sesion_id)
      : false;
    const refreshMaxAgeMs = this.calcularRefreshMaxAgeMs(recordarDispositivo);
    const nuevoRefreshRaw = generarTokenSeguro();
    const nuevoRefreshHash = hashearTokenSha256(nuevoRefreshRaw);
    const nuevaSesionId = randomUUID();
    const nuevaFamiliaId = randomUUID();
    const expiraEn = new Date(ahora.getTime() + refreshMaxAgeMs);

    const nuevoTokenVersion = await this.unitOfWork.ejecutarTransaccion(
      async (tx) => {
        const version =
          await this.usuarioRepo.actualizarPasswordIncrementandoVersion(
            usuario.id,
            nuevaHash,
            false,
            tx,
          );
        await this.sesionRepo.revocarTodasDeUsuario(usuario.id, ahora, tx);
        await this.sesionRepo.crearSesion(
          {
            id: nuevaSesionId,
            usuarioId: usuario.id,
            familiaId: nuevaFamiliaId,
            tokenHash: nuevoRefreshHash,
            recordarDispositivo,
            userAgent: meta.userAgent,
            ipOrigen: meta.ipOrigen,
            expiraEn,
          },
          tx,
        );
        await this.bitacora.registrarEvento(
          {
            evento: TipoEventoSeguridad.PASSWORD_CAMBIADO,
            actorUsuarioId: usuario.id,
            objetivoUsuarioId: usuario.id,
            centroId: usuario.centro?.id ?? null,
            ipOrigen: meta.ipOrigen,
            userAgent: meta.userAgent,
            detalles: { nueva_sesion_id: nuevaSesionId },
          },
          tx,
        );
        return version;
      },
    );

    const accessToken = await this.firmarAccessToken(
      usuario,
      nuevoTokenVersion,
      nuevaSesionId,
    );

    return {
      response: {
        mensaje:
          'Contraseña actualizada correctamente. Tus sesiones en otros dispositivos fueron cerradas.',
      },
      cookies: {
        accessToken,
        refreshToken: nuevoRefreshRaw,
        refreshMaxAgeMs,
      },
    };
  }

  async solicitarRecuperacion(
    dto: RecuperarPasswordRequestDto,
    meta: AuthRequestMeta,
  ): Promise<MensajeOperacionResponseDto> {
    const correo = normalizarCorreo(dto.correo);
    const usuario = await this.usuarioRepo.buscarPorCorreo(correo);

    if (!usuario || usuario.estado !== EstadoUsuario.ACTIVO) {
      return { mensaje: MENSAJE_RECUPERACION_GENERICO };
    }

    const ahora = new Date();
    const tokenRaw = generarTokenSeguro();
    const tokenHash = hashearTokenSha256(tokenRaw);
    const expiraEn = new Date(
      ahora.getTime() + this.authConfig.passwordResetTtlMinutes * MS_POR_MINUTO,
    );

    await this.unitOfWork.ejecutarTransaccion(async (tx) => {
      await this.tokenRecuperacionRepo.invalidarPendientesDeUsuario(
        usuario.id,
        ahora,
        tx,
      );
      await this.tokenRecuperacionRepo.crearToken(
        usuario.id,
        tokenHash,
        expiraEn,
        null,
        tx,
      );
      await this.bitacora.registrarEvento(
        {
          evento: TipoEventoSeguridad.RECUPERACION_SOLICITADA,
          actorUsuarioId: null,
          objetivoUsuarioId: usuario.id,
          centroId: usuario.centro?.id ?? null,
          ipOrigen: meta.ipOrigen,
          userAgent: meta.userAgent,
          detalles: { origen: 'AUTOSERVICIO' },
        },
        tx,
      );
    });

    const enlaceRestablecimiento = `${this.authConfig.frontendUrl}/restablecer-password?token=${encodeURIComponent(tokenRaw)}`;

    try {
      await this.mailPort.enviarRecuperacionPassword({
        destinatario: usuario.correo,
        nombreCompleto: usuario.nombreCompleto,
        enlaceRestablecimiento,
        expiraEnMinutos: this.authConfig.passwordResetTtlMinutes,
        asistidoPorJefatura: false,
      });
    } catch (error) {
      const detalle =
        error instanceof Error ? error.message : 'Error desconocido de correo';
      this.logger.error(
        `No se pudo entregar correo de recuperación autoservicio: ${detalle}`,
      );
    }

    return { mensaje: MENSAJE_RECUPERACION_GENERICO };
  }

  async validarTokenRecuperacion(
    tokenRaw: string,
  ): Promise<ValidarTokenRecuperacionResponseDto> {
    const ahora = new Date();
    const tokenHash = hashearTokenSha256(tokenRaw);
    const registro =
      await this.tokenRecuperacionRepo.buscarPorTokenHash(tokenHash);

    if (
      !registro ||
      registro.usadoEn !== null ||
      registro.expiraEn.getTime() <= ahora.getTime() ||
      registro.usuario.estado !== EstadoUsuario.ACTIVO
    ) {
      throw new ReglaNegocioException(
        MENSAJE_TOKEN_INVALIDO,
        CodigoDeViolacion.TOKEN_INVALIDO_O_EXPIRADO,
      );
    }

    return { valido: true };
  }

  async restablecerPassword(
    dto: RestablecerPasswordRequestDto,
    meta: AuthRequestMeta,
  ): Promise<MensajeOperacionResponseDto> {
    validarPoliticaPassword(dto.nueva_password);

    const ahora = new Date();
    const tokenHash = hashearTokenSha256(dto.token);
    const nuevaHash = await bcrypt.hash(dto.nueva_password, BCRYPT_COST);

    await this.unitOfWork.ejecutarTransaccion(async (tx) => {
      const registro = await this.tokenRecuperacionRepo.buscarPorTokenHash(
        tokenHash,
        tx,
      );

      if (
        !registro ||
        registro.usadoEn !== null ||
        registro.expiraEn.getTime() <= ahora.getTime() ||
        registro.usuario.estado !== EstadoUsuario.ACTIVO
      ) {
        throw new ReglaNegocioException(
          MENSAJE_TOKEN_INVALIDO,
          CodigoDeViolacion.TOKEN_INVALIDO_O_EXPIRADO,
        );
      }

      const consumido = await this.tokenRecuperacionRepo.consumirCondicional(
        registro.id,
        ahora,
        tx,
      );
      if (!consumido) {
        throw new ReglaNegocioException(
          MENSAJE_TOKEN_INVALIDO,
          CodigoDeViolacion.TOKEN_INVALIDO_O_EXPIRADO,
        );
      }

      await this.tokenRecuperacionRepo.invalidarPendientesDeUsuario(
        registro.usuarioId,
        ahora,
        tx,
      );
      await this.usuarioRepo.actualizarPasswordIncrementandoVersion(
        registro.usuarioId,
        nuevaHash,
        true,
        tx,
      );
      await this.sesionRepo.revocarTodasDeUsuario(
        registro.usuarioId,
        ahora,
        tx,
      );
      await this.bitacora.registrarEvento(
        {
          evento: TipoEventoSeguridad.RECUPERACION_COMPLETADA,
          actorUsuarioId: registro.usuarioId,
          objetivoUsuarioId: registro.usuarioId,
          centroId: registro.usuario.centro?.id ?? null,
          ipOrigen: meta.ipOrigen,
          userAgent: meta.userAgent,
        },
        tx,
      );
    });

    return {
      mensaje:
        'Tu contraseña ha sido actualizada correctamente. Ya puedes iniciar sesión.',
    };
  }

  async validarInvitacion(
    tokenRaw: string,
  ): Promise<ValidarInvitacionResponseDto> {
    const ahora = new Date();
    const tokenHash = hashearTokenSha256(tokenRaw);
    const record = await this.invitacionRepo.buscarPorTokenHash(tokenHash);

    if (!record) {
      throw new ReglaNegocioException(
        MENSAJE_TOKEN_INVALIDO,
        CodigoDeViolacion.TOKEN_INVALIDO_O_EXPIRADO,
      );
    }

    record.entity.validarVigenciaParaUso(ahora);
    this.validarCentroParaInvitacion(record);

    return {
      nombre_completo: record.entity.getNombreCompleto(),
      correo: record.entity.getCorreo(),
      rol: record.entity.getRol(),
      centro: record.centro,
      expira_en: record.entity.getExpiraEn().toISOString(),
    };
  }

  async aceptarInvitacion(
    dto: AceptarInvitacionRequestDto,
    refreshTokenPrevio: string | null,
    meta: AuthRequestMeta,
  ): Promise<AuthSessionResult> {
    validarPoliticaPassword(dto.password);

    const ahora = new Date();
    const tokenHash = hashearTokenSha256(dto.token);
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_COST);

    const refreshTokenRaw = generarTokenSeguro();
    const refreshTokenHash = hashearTokenSha256(refreshTokenRaw);
    const refreshMaxAgeMs = this.calcularRefreshMaxAgeMs(false);
    const expiraEn = new Date(ahora.getTime() + refreshMaxAgeMs);
    const sesionId = randomUUID();
    const familiaId = randomUUID();

    let usuarioCreado: UsuarioAuthRecord;

    try {
      usuarioCreado = await this.unitOfWork.ejecutarTransaccion(async (tx) => {
        const record = await this.invitacionRepo.buscarPorTokenHash(
          tokenHash,
          tx,
        );
        if (!record) {
          throw new ReglaNegocioException(
            MENSAJE_TOKEN_INVALIDO,
            CodigoDeViolacion.TOKEN_INVALIDO_O_EXPIRADO,
          );
        }

        record.entity.validarVigenciaParaUso(ahora);

        if (record.centro !== null && record.centroActivo === false) {
          throw new ReglaNegocioException(
            `El centro ${record.centro.clave} se encuentra inactivo y no admite nuevas asignaciones.`,
            CodigoDeViolacion.ESTADO_INVALIDO,
          );
        }

        const existente = await this.usuarioRepo.buscarPorCorreo(
          record.entity.getCorreo(),
          tx,
        );
        if (existente) {
          this.lanzarConflictoCorreoExistente(existente);
        }

        this.validarCentroParaInvitacion(record);

        const nuevoUsuario = await this.usuarioRepo.crearUsuarioConPerfil(
          {
            nombreCompleto: record.entity.getNombreCompleto(),
            correo: record.entity.getCorreo(),
            passwordEncriptada: passwordHash,
            rol: record.entity.getRol(),
            centroId: record.entity.getCentroId(),
            ahora,
            asignadoPorUsuarioId: record.entity.getInvitadoPorUsuarioId(),
          },
          tx,
        );

        const aceptada = record.entity.aceptar({
          usuarioCreadoId: nuevoUsuario.id,
          ahora,
        });

        const marcada = await this.invitacionRepo.marcarAceptadaCondicional(
          aceptada.getId(),
          nuevoUsuario.id,
          ahora,
          tx,
        );
        if (!marcada) {
          throw new ReglaNegocioException(
            MENSAJE_TOKEN_INVALIDO,
            CodigoDeViolacion.TOKEN_INVALIDO_O_EXPIRADO,
          );
        }

        if (refreshTokenPrevio) {
          await this.sesionRepo.revocarSesionPorTokenHash(
            hashearTokenSha256(refreshTokenPrevio),
            ahora,
            tx,
          );
        }

        await this.sesionRepo.crearSesion(
          {
            id: sesionId,
            usuarioId: nuevoUsuario.id,
            familiaId,
            tokenHash: refreshTokenHash,
            recordarDispositivo: false,
            userAgent: meta.userAgent,
            ipOrigen: meta.ipOrigen,
            expiraEn,
          },
          tx,
        );

        await this.bitacora.registrarEvento(
          {
            evento: TipoEventoSeguridad.INVITACION_ACEPTADA,
            actorUsuarioId: nuevoUsuario.id,
            objetivoUsuarioId: nuevoUsuario.id,
            centroId: aceptada.getCentroId(),
            ipOrigen: meta.ipOrigen,
            userAgent: meta.userAgent,
            detalles: {
              invitacion_id: aceptada.getId(),
              invitado_por_usuario_id: aceptada.getInvitadoPorUsuarioId(),
              rol: aceptada.getRol(),
            },
          },
          tx,
        );

        return nuevoUsuario;
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        await this.mapearErrorUnicidadAceptacion(error, tokenHash);
      }
      throw error;
    }

    const accessToken = await this.firmarAccessToken(
      usuarioCreado,
      usuarioCreado.tokenVersion,
      sesionId,
    );

    return {
      response: this.mapper.toSessionResponseFromRecord(usuarioCreado),
      cookies: {
        accessToken,
        refreshToken: refreshTokenRaw,
        refreshMaxAgeMs,
      },
    };
  }

  private async mapearErrorUnicidadAceptacion(
    error: Prisma.PrismaClientKnownRequestError,
    tokenHash: string,
  ): Promise<never> {
    const pistas = extraerPistasUniquePrisma(error);
    const invitacion = await this.invitacionRepo.buscarPorTokenHash(tokenHash);

    if (invitacion) {
      const usuarioExistente = await this.usuarioRepo.buscarPorCorreo(
        invitacion.entity.getCorreo(),
      );
      if (usuarioExistente && pistas.includes('correo')) {
        this.lanzarConflictoCorreoExistente(usuarioExistente);
      }

      if (
        invitacion.entity.getRol() === Roles.CONTRALOR &&
        invitacion.centro !== null &&
        (pistas.includes('centro_id') ||
          invitacion.contralorActivoUsuarioId !== null)
      ) {
        this.validarCentroParaInvitacion(invitacion);
      }

      if (usuarioExistente) {
        this.lanzarConflictoCorreoExistente(usuarioExistente);
      }
    }

    throw new ReglaNegocioException(
      'Se detectó un conflicto concurrente al activar la invitación. Intenta nuevamente.',
      CodigoDeViolacion.CONFLICTO_CONCURRENCIA,
    );
  }
}
