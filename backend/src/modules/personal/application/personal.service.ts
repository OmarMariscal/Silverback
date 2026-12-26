import { BITACORA_SEGURIDAD_TOKEN } from '@core/interfaces/bitacora/bitacora-seguridad-port.interface';
import type { IBitacoraSeguridadPort } from '@core/interfaces/bitacora/bitacora-seguridad-port.interface';
import { TipoEventoSeguridad } from '@core/interfaces/bitacora/tipo-evento-seguridad.enum';
import { MAIL_PORT_TOKEN } from '@core/interfaces/mail/mail-port.interface';
import type { IMailPort } from '@core/interfaces/mail/mail-port.interface';
import { SesionUsuario } from '@core/interfaces/sesion-usuario.interface';
import { UNIT_OF_WORK_TOKEN } from '@core/interfaces/unit-of-work.interface';
import type { IUnitOfWork } from '@core/interfaces/unit-of-work.interface';
import { toContextoSeguridad } from '@core/decorators/usuario-actual.decorador';
import {
  generarTokenSeguro,
  hashearTokenSha256,
} from '@domain/auth/politica-credenciales.util';
import { CodigoDeViolacion } from '@domain/codigos/codigo-violado.enum';
import { RecursoNoEncontradoException } from '@domain/excepciones/recurso-no-encontrado.exception';
import { ReglaNegocioException } from '@domain/excepciones/regla-negocio.exception';
import { EstadoInvitacion } from '@domain/personal/estado-invitacion.enum';
import { EstadoUsuario } from '@domain/personal/estado-usuario.enum';
import { GestionPersonalDomainService } from '@domain/personal/gestion-personal.domain-service';
import { InvitacionEntity } from '@domain/personal/invitacion.entity';
import { CentroDestinoGestion } from '@domain/personal/interfaces/centro-destino-gestion.interface';
import { SujetoGestionPersonal } from '@domain/personal/interfaces/sujeto-gestion-personal.interface';
import { Roles } from '@domain/roles/roles.enum';
import { TransactionHandle } from '@domain/shared/transaction.interface';
import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { MensajeOperacionResponseDto } from '@core/auth/dto/response/mensaje-operacion.response.dto';
import { CambiarCentroUsuarioRequestDto } from '../dto/request/cambiar-centro-usuario.request.dto';
import { CrearInvitacionRequestDto } from '../dto/request/crear-invitacion.request.dto';
import { InhabilitarUsuarioRequestDto } from '../dto/request/inhabilitar-usuario.request.dto';
import { IntercambiarContraloresRequestDto } from '../dto/request/intercambiar-contralores.request.dto';
import { ReactivarUsuarioRequestDto } from '../dto/request/reactivar-usuario.request.dto';
import { CambioCentroResponseDto } from '../dto/response/cambio-centro.response.dto';
import { EstadoUsuarioResponseDto } from '../dto/response/estado-usuario.response.dto';
import { HistorialCentrosResponseDto } from '../dto/response/historial-centros.response.dto';
import { IntercambiarContraloresResponseDto } from '../dto/response/intercambiar-contralores.response.dto';
import { InvitacionItemDto } from '../dto/response/invitacion-item.dto';
import { InvitacionesListResponseDto } from '../dto/response/invitaciones-list.response.dto';
import { PersonalResumenResponseDto } from '../dto/response/personal-resumen.response.dto';
import { PersonalResponseMapper } from '../infrastructure/mappers/personal-response.mapper';
import {
  cargarPersonalConfig,
  MS_POR_HORA_PERSONAL,
  MS_POR_MINUTO_PERSONAL,
} from '../infrastructure/utils/personal-config.util';
import { extraerPistasUniquePrisma } from '../infrastructure/utils/prisma-unique-error.util';
import { CentroDestinoRecord } from './ports/centro-destino-record.interface';
import { InvitacionPersonalRecord } from './ports/invitacion-personal-record.interface';
import { PersonalConfig } from './ports/personal-config.interface';
import { PERSONAL_QUERY_REPOSITORY_TOKEN } from './ports/personal-query-repository.interface';
import type { IPersonalQueryRepository } from './ports/personal-query-repository.interface';
import { PERSONAL_REPOSITORY_TOKEN } from './ports/personal-repository.interface';
import type { IPersonalRepository } from './ports/personal-repository.interface';
import { PersonalRequestMeta } from './ports/personal-request-meta.interface';
import { UsuarioGestionRecord } from './ports/usuario-gestion-record.interface';

const MENSAJE_INVITACION_PENDIENTE_DUPLICADA =
  'Ya existe una invitación pendiente para este correo. Puedes reenviarla o revocarla.';
const MENSAJE_CORREO_YA_REGISTRADO =
  'El correo ya pertenece a un usuario activo en SIMA.';
const MENSAJE_INVITACION_REVOCADA =
  'La invitación ha sido revocada y su enlace quedó invalidado.';
const MENSAJE_RECUPERACION_ENVIADA =
  'Se envió un enlace temporal de recuperación de contraseña al correo del usuario.';
const MENSAJE_ACCESO_DENEGADO_RECURSO =
  'No tienes jurisdicción sobre el centro o usuario solicitado.';

@Injectable()
export class PersonalService {
  private readonly personalConfig: PersonalConfig;

  constructor(
    configService: ConfigService,
    @Inject(UNIT_OF_WORK_TOKEN)
    private readonly unitOfWork: IUnitOfWork,
    @Inject(MAIL_PORT_TOKEN)
    private readonly mailPort: IMailPort,
    @Inject(BITACORA_SEGURIDAD_TOKEN)
    private readonly bitacora: IBitacoraSeguridadPort,
    @Inject(PERSONAL_QUERY_REPOSITORY_TOKEN)
    private readonly queryRepo: IPersonalQueryRepository,
    @Inject(PERSONAL_REPOSITORY_TOKEN)
    private readonly personalRepo: IPersonalRepository,
    private readonly mapper: PersonalResponseMapper,
  ) {
    this.personalConfig = cargarPersonalConfig(configService);
  }

  private async estaUsuarioEnJurisdiccionActor(
    sesion: SesionUsuario,
    usuario: UsuarioGestionRecord,
    tx?: TransactionHandle,
  ): Promise<boolean> {
    if (sesion.rol === Roles.CONTRALOR_GENERAL) {
      return true;
    }

    if (usuario.rol !== Roles.CONTRALOR && usuario.rol !== Roles.AUDITOR) {
      return false;
    }

    if (usuario.centro !== null) {
      return usuario.centroJefaUsuarioId === sesion.usuario_id;
    }

    const ultimoHistorial =
      await this.queryRepo.obtenerJefaUsuarioIdDeUltimoHistorial(
        usuario.id,
        tx,
      );

    if (ultimoHistorial.tieneHistorial) {
      return ultimoHistorial.jefaUsuarioId === sesion.usuario_id;
    }

    return usuario.invitacionOrigenInvitadoPorUsuarioId === sesion.usuario_id;
  }

  private validarJurisdiccionInvitacion(
    sesion: SesionUsuario,
    record: InvitacionPersonalRecord,
  ): void {
    if (sesion.rol === Roles.CONTRALOR_GENERAL) {
      return;
    }

    const rolInvitado = record.entity.getRol();
    if (rolInvitado !== Roles.CONTRALOR && rolInvitado !== Roles.AUDITOR) {
      throw new ReglaNegocioException(
        MENSAJE_ACCESO_DENEGADO_RECURSO,
        CodigoDeViolacion.ACCESO_DENEGADO,
      );
    }

    if (record.entity.getCentroId() !== null) {
      if (record.centroJefaUsuarioId !== sesion.usuario_id) {
        throw new ReglaNegocioException(
          MENSAJE_ACCESO_DENEGADO_RECURSO,
          CodigoDeViolacion.ACCESO_DENEGADO,
        );
      }
      return;
    }

    if (record.entity.getInvitadoPorUsuarioId() !== sesion.usuario_id) {
      throw new ReglaNegocioException(
        MENSAJE_ACCESO_DENEGADO_RECURSO,
        CodigoDeViolacion.ACCESO_DENEGADO,
      );
    }
  }

  private mapearSujetoGestion(
    usuario: UsuarioGestionRecord,
    enJurisdiccionActor: boolean,
  ): SujetoGestionPersonal {
    return {
      usuarioId: usuario.id,
      rol: usuario.rol,
      estado: usuario.estado,
      centroId: usuario.centro?.id ?? null,
      enJurisdiccionActor,
    };
  }

  private mapearCentroDestinoGestion(
    sesion: SesionUsuario,
    centro: CentroDestinoRecord,
  ): CentroDestinoGestion {
    return {
      centroId: centro.id,
      clave: centro.clave,
      activo: centro.activo,
      enJurisdiccionActor:
        sesion.rol === Roles.CONTRALOR_GENERAL ||
        centro.jefaUsuarioId === sesion.usuario_id,
      contralorActivoUsuarioId: centro.contralorActivoUsuarioId,
      contralorActivoNombre: centro.contralorActivoNombre,
    };
  }

  private async mapearErrorCentroOcupadoSiAplica(
    error: Prisma.PrismaClientKnownRequestError,
    rolUsuario: Roles,
    usuarioId: string,
    centroDestinoId: string | null,
  ): Promise<never> {
    const pistas = extraerPistasUniquePrisma(error);

    if (
      rolUsuario === Roles.CONTRALOR &&
      centroDestinoId !== null &&
      pistas.includes('centro_id')
    ) {
      const centroActual =
        await this.queryRepo.buscarCentroDestinoPorId(centroDestinoId);
      if (centroActual) {
        GestionPersonalDomainService.validarCentroDisponibleParaContralor(
          {
            centroId: centroActual.id,
            clave: centroActual.clave,
            activo: centroActual.activo,
            enJurisdiccionActor: true,
            contralorActivoUsuarioId: centroActual.contralorActivoUsuarioId,
            contralorActivoNombre: centroActual.contralorActivoNombre,
          },
          usuarioId,
        );
      }
    }

    throw new ReglaNegocioException(
      'Se detectó un conflicto concurrente al actualizar la adscripción. Intenta nuevamente.',
      CodigoDeViolacion.CONFLICTO_CONCURRENCIA,
    );
  }

  private construirEnlaceActivacion(tokenRaw: string): string {
    return `${this.personalConfig.frontendUrl}/invitacion?token=${encodeURIComponent(tokenRaw)}`;
  }

  private construirEnlaceRestablecimiento(tokenRaw: string): string {
    return `${this.personalConfig.frontendUrl}/restablecer-password?token=${encodeURIComponent(tokenRaw)}`;
  }

  async obtenerResumen(
    sesion: SesionUsuario,
  ): Promise<PersonalResumenResponseDto> {
    const ctx = toContextoSeguridad(sesion);

    const [
      centros,
      usuariosSinCentro,
      usuariosInhabilitados,
      invitacionesPendientes,
    ] = await Promise.all([
      this.queryRepo.obtenerCentrosActivosResumen(ctx),
      this.queryRepo.obtenerUsuariosSinCentroResumen(ctx),
      this.queryRepo.obtenerUsuariosInhabilitadosResumen(ctx),
      this.queryRepo.contarInvitacionesPendientes(ctx),
    ]);

    return this.mapper.toResumenResponse(
      centros,
      usuariosSinCentro,
      usuariosInhabilitados,
      invitacionesPendientes,
    );
  }

  async listarInvitaciones(
    sesion: SesionUsuario,
    estado?: EstadoInvitacion,
  ): Promise<InvitacionesListResponseDto> {
    const ctx = toContextoSeguridad(sesion);
    const estadoFiltro = estado ?? EstadoInvitacion.PENDIENTE;
    const records = await this.queryRepo.listarInvitaciones(ctx, estadoFiltro);

    return {
      data: records.map((record) => this.mapper.toInvitacionItemDto(record)),
    };
  }

  async crearInvitacion(
    sesion: SesionUsuario,
    dto: CrearInvitacionRequestDto,
    meta: PersonalRequestMeta,
  ): Promise<InvitacionItemDto> {
    const centroIdNormalizado =
      dto.centro_id !== undefined &&
      dto.centro_id !== null &&
      dto.centro_id.trim().length > 0
        ? dto.centro_id.trim()
        : null;

    // Validación temprana de jerarquía para impedir sondeo de centros por rol no autorizado
    InvitacionEntity.validarJerarquiaEmision(
      sesion.actor,
      dto.rol,
      centroIdNormalizado,
    );

    let centroRecord: CentroDestinoRecord | null = null;
    if (centroIdNormalizado !== null) {
      centroRecord =
        await this.queryRepo.buscarCentroDestinoPorId(centroIdNormalizado);
      if (!centroRecord) {
        throw new RecursoNoEncontradoException(
          'CentroUniversitario',
          centroIdNormalizado,
          sesion.usuario_id,
        );
      }
    }

    const ahora = new Date();
    const tokenRaw = generarTokenSeguro();
    const tokenHash = hashearTokenSha256(tokenRaw);
    const expiraEn = new Date(
      ahora.getTime() +
        this.personalConfig.invitationTtlHours * MS_POR_HORA_PERSONAL,
    );

    const centroEnJurisdiccionActor =
      centroRecord !== null
        ? sesion.rol === Roles.CONTRALOR_GENERAL ||
          centroRecord.jefaUsuarioId === sesion.usuario_id
        : undefined;

    const entity = InvitacionEntity.crearNueva({
      id: randomUUID(),
      actor: sesion.actor,
      invitadoPorUsuarioId: sesion.usuario_id,
      nombreCompleto: dto.nombre_completo,
      correo: dto.correo,
      rol: dto.rol,
      centroId: centroIdNormalizado,
      tokenHash,
      expiraEn,
      centroEnJurisdiccionActor,
      dominiosPermitidos: this.personalConfig.allowedEmailDomains,
      fechaCreacion: ahora,
    });

    if (centroRecord !== null && !centroRecord.activo) {
      throw new ReglaNegocioException(
        `El centro ${centroRecord.clave} se encuentra inactivo y no admite nuevas asignaciones.`,
        CodigoDeViolacion.ESTADO_INVALIDO,
      );
    }

    const correoNormalizado = entity.getCorreo();
    const usuarioExistente =
      await this.queryRepo.buscarUsuarioPorCorreo(correoNormalizado);

    if (usuarioExistente) {
      if (usuarioExistente.estado === EstadoUsuario.INACTIVO) {
        const enJurisdiccion = await this.estaUsuarioEnJurisdiccionActor(
          sesion,
          usuarioExistente,
        );

        if (!enJurisdiccion) {
          throw new ReglaNegocioException(
            MENSAJE_CORREO_YA_REGISTRADO,
            CodigoDeViolacion.CORREO_YA_REGISTRADO,
          );
        }

        throw new ReglaNegocioException(
          'Ya existe una cuenta inhabilitada con este correo. Usa la opción Reactivar para conservar su historial.',
          CodigoDeViolacion.USUARIO_EXISTENTE_INACTIVO,
          {
            usuario_id: usuarioExistente.id,
            nombre_completo: usuarioExistente.nombreCompleto,
            rol: usuarioExistente.rol,
            fecha_baja: usuarioExistente.fechaBaja
              ? usuarioExistente.fechaBaja.toISOString()
              : null,
            motivo_baja: usuarioExistente.motivoBaja,
          },
        );
      }

      throw new ReglaNegocioException(
        MENSAJE_CORREO_YA_REGISTRADO,
        CodigoDeViolacion.CORREO_YA_REGISTRADO,
      );
    }

    const existePendiente =
      await this.queryRepo.existeInvitacionPendientePorCorreo(
        correoNormalizado,
      );
    if (existePendiente) {
      throw new ReglaNegocioException(
        MENSAJE_INVITACION_PENDIENTE_DUPLICADA,
        CodigoDeViolacion.INVITACION_PENDIENTE_EXISTENTE,
      );
    }

    if (entity.getRol() === Roles.CONTRALOR && centroRecord !== null) {
      GestionPersonalDomainService.validarCentroDisponibleParaContralor(
        this.mapearCentroDestinoGestion(sesion, centroRecord),
      );
    }

    try {
      await this.unitOfWork.ejecutarTransaccion(async (tx) => {
        await this.personalRepo.crearInvitacion(
          {
            id: entity.getId(),
            correo: correoNormalizado,
            nombreCompleto: entity.getNombreCompleto(),
            rol: entity.getRol(),
            centroId: entity.getCentroId(),
            estado: entity.getEstado(),
            tokenHash: entity.getTokenHash(),
            expiraEn: entity.getExpiraEn(),
            invitadoPorUsuarioId: entity.getInvitadoPorUsuarioId(),
            fechaCreacion: entity.getFechaCreacion(),
          },
          tx,
        );

        await this.bitacora.registrarEvento(
          {
            evento: TipoEventoSeguridad.INVITACION_ENVIADA,
            actorUsuarioId: sesion.usuario_id,
            objetivoUsuarioId: null,
            centroId: entity.getCentroId(),
            ipOrigen: meta.ipOrigen,
            userAgent: meta.userAgent,
            detalles: {
              invitacion_id: entity.getId(),
              rol: entity.getRol(),
              correo_destino: correoNormalizado,
            },
          },
          tx,
        );
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const pistas = extraerPistasUniquePrisma(error);
        if (
          pistas.includes('invitacion_correo_pendiente_uniq') ||
          pistas.includes('correo')
        ) {
          throw new ReglaNegocioException(
            MENSAJE_INVITACION_PENDIENTE_DUPLICADA,
            CodigoDeViolacion.INVITACION_PENDIENTE_EXISTENTE,
          );
        }

        throw new ReglaNegocioException(
          'Se detectó un conflicto concurrente al emitir la invitación. Intenta nuevamente.',
          CodigoDeViolacion.CONFLICTO_CONCURRENCIA,
        );
      }

      throw error;
    }

    // Fuera de la transacción; se propaga error explícito si falla SMTP
    await this.mailPort.enviarInvitacion({
      destinatario: correoNormalizado,
      nombreCompleto: entity.getNombreCompleto(),
      rol: entity.getRol(),
      centroNombre: centroRecord?.nombre ?? null,
      centroClave: centroRecord?.clave ?? null,
      enlaceActivacion: this.construirEnlaceActivacion(tokenRaw),
      expiraEnHoras: this.personalConfig.invitationTtlHours,
      emitidoPorNombre: sesion.nombre_completo,
    });

    return this.mapper.toInvitacionItemDto({
      entity,
      centro: centroRecord
        ? {
            id: centroRecord.id,
            clave: centroRecord.clave,
            nombre: centroRecord.nombre,
          }
        : null,
      centroJefaUsuarioId: centroRecord?.jefaUsuarioId ?? null,
    });
  }

  async reenviarInvitacion(
    sesion: SesionUsuario,
    invitacionId: string,
    meta: PersonalRequestMeta,
  ): Promise<InvitacionItemDto> {
    const record = await this.queryRepo.buscarInvitacionPorId(invitacionId);
    if (!record) {
      throw new RecursoNoEncontradoException(
        'InvitacionUsuario',
        invitacionId,
        sesion.usuario_id,
      );
    }

    this.validarJurisdiccionInvitacion(sesion, record);

    const ahora = new Date();
    const nuevoTokenRaw = generarTokenSeguro();
    const nuevoTokenHash = hashearTokenSha256(nuevoTokenRaw);
    const nuevaExpiracion = new Date(
      ahora.getTime() +
        this.personalConfig.invitationTtlHours * MS_POR_HORA_PERSONAL,
    );

    const reenviada = record.entity.reenviar({
      nuevoTokenHash,
      nuevaExpiracion,
      ahora,
    });

    await this.unitOfWork.ejecutarTransaccion(async (tx) => {
      const actualizada =
        await this.personalRepo.actualizarReenvioInvitacionCondicional(
          reenviada.getId(),
          reenviada.getTokenHash(),
          reenviada.getExpiraEn(),
          ahora,
          tx,
        );

      if (!actualizada) {
        throw new ReglaNegocioException(
          'No fue posible reenviar la invitación porque ya no se encuentra pendiente o ha expirado.',
          CodigoDeViolacion.ESTADO_INVALIDO,
        );
      }

      await this.bitacora.registrarEvento(
        {
          evento: TipoEventoSeguridad.INVITACION_REENVIADA,
          actorUsuarioId: sesion.usuario_id,
          objetivoUsuarioId: null,
          centroId: reenviada.getCentroId(),
          ipOrigen: meta.ipOrigen,
          userAgent: meta.userAgent,
          detalles: {
            invitacion_id: reenviada.getId(),
            rol: reenviada.getRol(),
            nueva_expiracion: reenviada.getExpiraEn().toISOString(),
          },
        },
        tx,
      );
    });

    // Fuera de la transacción; se propaga error explícito si falla SMTP
    await this.mailPort.enviarInvitacion({
      destinatario: reenviada.getCorreo(),
      nombreCompleto: reenviada.getNombreCompleto(),
      rol: reenviada.getRol(),
      centroNombre: record.centro?.nombre ?? null,
      centroClave: record.centro?.clave ?? null,
      enlaceActivacion: this.construirEnlaceActivacion(nuevoTokenRaw),
      expiraEnHoras: this.personalConfig.invitationTtlHours,
      emitidoPorNombre: sesion.nombre_completo,
    });

    return this.mapper.toInvitacionItemDto({
      entity: reenviada,
      centro: record.centro,
      centroJefaUsuarioId: record.centroJefaUsuarioId,
    });
  }

  async revocarInvitacion(
    sesion: SesionUsuario,
    invitacionId: string,
    meta: PersonalRequestMeta,
  ): Promise<MensajeOperacionResponseDto> {
    const record = await this.queryRepo.buscarInvitacionPorId(invitacionId);
    if (!record) {
      throw new RecursoNoEncontradoException(
        'InvitacionUsuario',
        invitacionId,
        sesion.usuario_id,
      );
    }

    this.validarJurisdiccionInvitacion(sesion, record);

    const ahora = new Date();
    const revocada = record.entity.revocar(ahora);

    await this.unitOfWork.ejecutarTransaccion(async (tx) => {
      const actualizada = await this.personalRepo.revocarInvitacionCondicional(
        revocada.getId(),
        ahora,
        tx,
      );

      if (!actualizada) {
        throw new ReglaNegocioException(
          'La invitación ya no se encuentra en estado PENDIENTE.',
          CodigoDeViolacion.ESTADO_INVALIDO,
        );
      }

      await this.bitacora.registrarEvento(
        {
          evento: TipoEventoSeguridad.INVITACION_REVOCADA,
          actorUsuarioId: sesion.usuario_id,
          objetivoUsuarioId: null,
          centroId: revocada.getCentroId(),
          ipOrigen: meta.ipOrigen,
          userAgent: meta.userAgent,
          detalles: {
            invitacion_id: revocada.getId(),
            rol: revocada.getRol(),
          },
        },
        tx,
      );
    });

    return { mensaje: MENSAJE_INVITACION_REVOCADA };
  }

  async cambiarCentroUsuario(
    sesion: SesionUsuario,
    usuarioId: string,
    dto: CambiarCentroUsuarioRequestDto,
    meta: PersonalRequestMeta,
  ): Promise<CambioCentroResponseDto> {
    const ahora = new Date();
    const centroDestinoId = dto.centro_id;
    let rolUsuario: Roles = Roles.CONTRALOR;

    try {
      return await this.unitOfWork.ejecutarTransaccion(async (tx) => {
        const usuario = await this.queryRepo.buscarUsuarioPorId(usuarioId, tx);
        if (!usuario) {
          throw new RecursoNoEncontradoException(
            'Usuario',
            usuarioId,
            sesion.usuario_id,
          );
        }

        rolUsuario = usuario.rol;
        const enJurisdiccion = await this.estaUsuarioEnJurisdiccionActor(
          sesion,
          usuario,
          tx,
        );

        let centroDestinoRecord: CentroDestinoRecord | null = null;
        if (centroDestinoId !== null) {
          centroDestinoRecord = await this.queryRepo.buscarCentroDestinoPorId(
            centroDestinoId,
            tx,
          );
          if (!centroDestinoRecord) {
            throw new RecursoNoEncontradoException(
              'CentroUniversitario',
              centroDestinoId,
              sesion.usuario_id,
            );
          }
        }

        const motivoLimpio = GestionPersonalDomainService.validarTraslado({
          actor: sesion.actor,
          usuario: this.mapearSujetoGestion(usuario, enJurisdiccion),
          centroDestino: centroDestinoRecord
            ? this.mapearCentroDestinoGestion(sesion, centroDestinoRecord)
            : null,
          motivo: dto.motivo,
        });

        if (!usuario.perfilId) {
          throw new ReglaNegocioException(
            'El usuario no cuenta con un perfil operativo asociado.',
            CodigoDeViolacion.ESTADO_INVALIDO,
          );
        }

        const centroAnterior = usuario.centro;
        const centroNuevo = centroDestinoRecord
          ? {
              id: centroDestinoRecord.id,
              clave: centroDestinoRecord.clave,
              nombre: centroDestinoRecord.nombre,
            }
          : null;

        await this.personalRepo.actualizarCentroPerfil(
          usuario.rol,
          usuario.perfilId,
          centroDestinoId,
          tx,
        );
        await this.personalRepo.cerrarHistorialesAbiertos(
          usuario.id,
          ahora,
          tx,
        );

        if (centroDestinoId !== null) {
          await this.personalRepo.abrirHistorialAsignacion(
            usuario.id,
            centroDestinoId,
            usuario.rol,
            ahora,
            motivoLimpio ??
              (centroAnterior === null
                ? 'Asignación de centro'
                : 'Traslado de centro'),
            sesion.usuario_id,
            tx,
          );
        }

        await this.personalRepo.incrementarTokenVersion(usuario.id, tx);

        let actividadesDesvinculadas = 0;
        if (usuario.rol === Roles.AUDITOR && centroAnterior !== null) {
          actividadesDesvinculadas =
            await this.personalRepo.desvincularAuditorDePoasEditables(
              usuario.perfilId,
              centroAnterior.id,
              tx,
            );
        }

        await this.bitacora.registrarEvento(
          {
            evento: TipoEventoSeguridad.USUARIO_TRASLADADO,
            actorUsuarioId: sesion.usuario_id,
            objetivoUsuarioId: usuario.id,
            centroId: centroNuevo?.id ?? centroAnterior?.id ?? null,
            ipOrigen: meta.ipOrigen,
            userAgent: meta.userAgent,
            detalles: {
              rol: usuario.rol,
              centro_anterior_id: centroAnterior?.id ?? null,
              centro_anterior_clave: centroAnterior?.clave ?? null,
              centro_nuevo_id: centroNuevo?.id ?? null,
              centro_nuevo_clave: centroNuevo?.clave ?? null,
              motivo: motivoLimpio,
              actividades_desvinculadas: actividadesDesvinculadas,
            },
          },
          tx,
        );

        const mensaje =
          centroNuevo === null
            ? 'El usuario quedó sin Centro Universitario asignado con efecto inmediato.'
            : centroAnterior === null
              ? `Usuario asignado al centro ${centroNuevo.clave} con efecto inmediato.`
              : `Usuario trasladado de ${centroAnterior.clave} a ${centroNuevo.clave} con efecto inmediato.`;

        return {
          usuario_id: usuario.id,
          rol: usuario.rol,
          centro_anterior: centroAnterior,
          centro_nuevo: centroNuevo,
          mensaje,
        };
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        await this.mapearErrorCentroOcupadoSiAplica(
          error,
          rolUsuario,
          usuarioId,
          centroDestinoId,
        );
      }

      throw error;
    }
  }

  async intercambiarContralores(
    sesion: SesionUsuario,
    dto: IntercambiarContraloresRequestDto,
    meta: PersonalRequestMeta,
  ): Promise<IntercambiarContraloresResponseDto> {
    const ahora = new Date();

    try {
      return await this.unitOfWork.ejecutarTransaccion(async (tx) => {
        const [usuarioA, usuarioB] = await Promise.all([
          this.queryRepo.buscarUsuarioPorId(dto.contralor_a_usuario_id, tx),
          this.queryRepo.buscarUsuarioPorId(dto.contralor_b_usuario_id, tx),
        ]);

        if (!usuarioA || !usuarioB) {
          const faltanteId = !usuarioA
            ? dto.contralor_a_usuario_id
            : dto.contralor_b_usuario_id;
          throw new RecursoNoEncontradoException(
            'Usuario',
            faltanteId,
            sesion.usuario_id,
          );
        }

        const [enJurisdiccionA, enJurisdiccionB] = await Promise.all([
          this.estaUsuarioEnJurisdiccionActor(sesion, usuarioA, tx),
          this.estaUsuarioEnJurisdiccionActor(sesion, usuarioB, tx),
        ]);

        const motivoLimpio = GestionPersonalDomainService.validarIntercambio({
          actor: sesion.actor,
          contralorA: this.mapearSujetoGestion(usuarioA, enJurisdiccionA),
          contralorB: this.mapearSujetoGestion(usuarioB, enJurisdiccionB),
          motivo: dto.motivo,
        });

        if (
          !usuarioA.perfilId ||
          !usuarioB.perfilId ||
          !usuarioA.centro ||
          !usuarioB.centro
        ) {
          throw new ReglaNegocioException(
            'Ambos Contralores deben tener perfil operativo y centro asignado.',
            CodigoDeViolacion.ESTADO_INVALIDO,
          );
        }

        if (usuarioA.centroActivo === false) {
          throw new ReglaNegocioException(
            `El centro ${usuarioA.centro.clave} se encuentra inactivo y no admite intercambios.`,
            CodigoDeViolacion.ESTADO_INVALIDO,
          );
        }

        if (usuarioB.centroActivo === false) {
          throw new ReglaNegocioException(
            `El centro ${usuarioB.centro.clave} se encuentra inactivo y no admite intercambios.`,
            CodigoDeViolacion.ESTADO_INVALIDO,
          );
        }

        const centroA = usuarioA.centro;
        const centroB = usuarioB.centro;
        const motivoHistorial =
          motivoLimpio ?? 'Intercambio bienal de titularidad';

        await this.personalRepo.intercambiarCentrosContralores(
          usuarioA.perfilId,
          centroA.id,
          usuarioB.perfilId,
          centroB.id,
          tx,
        );

        await this.personalRepo.cerrarHistorialesAbiertos(
          usuarioA.id,
          ahora,
          tx,
        );
        await this.personalRepo.cerrarHistorialesAbiertos(
          usuarioB.id,
          ahora,
          tx,
        );

        await this.personalRepo.abrirHistorialAsignacion(
          usuarioA.id,
          centroB.id,
          Roles.CONTRALOR,
          ahora,
          motivoHistorial,
          sesion.usuario_id,
          tx,
        );
        await this.personalRepo.abrirHistorialAsignacion(
          usuarioB.id,
          centroA.id,
          Roles.CONTRALOR,
          ahora,
          motivoHistorial,
          sesion.usuario_id,
          tx,
        );

        // Orden determinista por usuario_id para evitar interbloqueos en intercambios concurrentes (A,B) vs (B,A)
        const idsOrdenados = [usuarioA.id, usuarioB.id].sort((a, b) =>
          a.localeCompare(b),
        );
        await this.personalRepo.incrementarTokenVersion(idsOrdenados[0], tx);
        await this.personalRepo.incrementarTokenVersion(idsOrdenados[1], tx);

        await this.bitacora.registrarEvento(
          {
            evento: TipoEventoSeguridad.CONTRALORES_INTERCAMBIADOS,
            actorUsuarioId: sesion.usuario_id,
            objetivoUsuarioId: usuarioA.id,
            centroId: centroA.id,
            ipOrigen: meta.ipOrigen,
            userAgent: meta.userAgent,
            detalles: {
              contralor_a_usuario_id: usuarioA.id,
              contralor_b_usuario_id: usuarioB.id,
              centro_a_id: centroA.id,
              centro_a_clave: centroA.clave,
              centro_b_id: centroB.id,
              centro_b_clave: centroB.clave,
              motivo: motivoLimpio,
            },
          },
          tx,
        );

        return {
          contralor_a: {
            usuario_id: usuarioA.id,
            rol: Roles.CONTRALOR,
            centro_anterior: centroA,
            centro_nuevo: centroB,
            mensaje: `Trasladado de ${centroA.clave} a ${centroB.clave}.`,
          },
          contralor_b: {
            usuario_id: usuarioB.id,
            rol: Roles.CONTRALOR,
            centro_anterior: centroB,
            centro_nuevo: centroA,
            mensaje: `Trasladado de ${centroB.clave} a ${centroA.clave}.`,
          },
          mensaje: `Intercambio bienal ejecutado correctamente entre ${centroA.clave} y ${centroB.clave}.`,
        };
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ReglaNegocioException(
          'Se detectó un conflicto concurrente durante el intercambio. Intenta nuevamente.',
          CodigoDeViolacion.CONFLICTO_CONCURRENCIA,
        );
      }

      throw error;
    }
  }

  async inhabilitarUsuario(
    sesion: SesionUsuario,
    usuarioId: string,
    dto: InhabilitarUsuarioRequestDto,
    meta: PersonalRequestMeta,
  ): Promise<EstadoUsuarioResponseDto> {
    const ahora = new Date();

    return this.unitOfWork.ejecutarTransaccion(async (tx) => {
      const usuario = await this.queryRepo.buscarUsuarioPorId(usuarioId, tx);
      if (!usuario) {
        throw new RecursoNoEncontradoException(
          'Usuario',
          usuarioId,
          sesion.usuario_id,
        );
      }

      const enJurisdiccion = await this.estaUsuarioEnJurisdiccionActor(
        sesion,
        usuario,
        tx,
      );

      const motivoLimpio = GestionPersonalDomainService.validarInhabilitacion({
        actor: sesion.actor,
        usuario: this.mapearSujetoGestion(usuario, enJurisdiccion),
        motivoBaja: dto.motivo_baja,
        actorUsuarioId: sesion.usuario_id,
      });

      if (!usuario.perfilId) {
        throw new ReglaNegocioException(
          'El usuario no cuenta con un perfil operativo asociado.',
          CodigoDeViolacion.ESTADO_INVALIDO,
        );
      }

      const centroAnterior = usuario.centro;

      await this.personalRepo.inhabilitarUsuario(
        usuario.id,
        motivoLimpio,
        ahora,
        sesion.usuario_id,
        tx,
      );

      if (centroAnterior !== null) {
        await this.personalRepo.actualizarCentroPerfil(
          usuario.rol,
          usuario.perfilId,
          null,
          tx,
        );
      }

      await this.personalRepo.cerrarHistorialesAbiertos(usuario.id, ahora, tx);
      await this.personalRepo.revocarTodasSesionesDeUsuario(
        usuario.id,
        ahora,
        tx,
      );
      await this.personalRepo.invalidarTokensRecuperacionPendientes(
        usuario.id,
        ahora,
        tx,
      );

      let actividadesDesvinculadas = 0;
      if (usuario.rol === Roles.AUDITOR && centroAnterior !== null) {
        actividadesDesvinculadas =
          await this.personalRepo.desvincularAuditorDePoasEditables(
            usuario.perfilId,
            centroAnterior.id,
            tx,
          );
      }

      await this.bitacora.registrarEvento(
        {
          evento: TipoEventoSeguridad.USUARIO_INHABILITADO,
          actorUsuarioId: sesion.usuario_id,
          objetivoUsuarioId: usuario.id,
          centroId: centroAnterior?.id ?? null,
          ipOrigen: meta.ipOrigen,
          userAgent: meta.userAgent,
          detalles: {
            rol: usuario.rol,
            centro_anterior_id: centroAnterior?.id ?? null,
            centro_anterior_clave: centroAnterior?.clave ?? null,
            motivo_baja: motivoLimpio,
            actividades_desvinculadas: actividadesDesvinculadas,
          },
        },
        tx,
      );

      return {
        usuario_id: usuario.id,
        estado: EstadoUsuario.INACTIVO,
        centro: null,
        mensaje:
          'La cuenta ha sido inhabilitada y sus sesiones fueron revocadas.',
      };
    });
  }

  async reactivarUsuario(
    sesion: SesionUsuario,
    usuarioId: string,
    dto: ReactivarUsuarioRequestDto,
    meta: PersonalRequestMeta,
  ): Promise<EstadoUsuarioResponseDto> {
    const ahora = new Date();
    const centroDestinoId = dto.centro_id ?? null;
    let rolUsuario: Roles = Roles.CONTRALOR;

    try {
      return await this.unitOfWork.ejecutarTransaccion(async (tx) => {
        const usuario = await this.queryRepo.buscarUsuarioPorId(usuarioId, tx);
        if (!usuario) {
          throw new RecursoNoEncontradoException(
            'Usuario',
            usuarioId,
            sesion.usuario_id,
          );
        }

        rolUsuario = usuario.rol;
        const enJurisdiccion = await this.estaUsuarioEnJurisdiccionActor(
          sesion,
          usuario,
          tx,
        );

        let centroDestinoRecord: CentroDestinoRecord | null = null;
        if (centroDestinoId !== null) {
          centroDestinoRecord = await this.queryRepo.buscarCentroDestinoPorId(
            centroDestinoId,
            tx,
          );
          if (!centroDestinoRecord) {
            throw new RecursoNoEncontradoException(
              'CentroUniversitario',
              centroDestinoId,
              sesion.usuario_id,
            );
          }
        }

        const motivoLimpio = GestionPersonalDomainService.validarReactivacion({
          actor: sesion.actor,
          usuario: this.mapearSujetoGestion(usuario, enJurisdiccion),
          centroDestino: centroDestinoRecord
            ? this.mapearCentroDestinoGestion(sesion, centroDestinoRecord)
            : null,
          motivo: dto.motivo,
        });

        if (!usuario.perfilId) {
          throw new ReglaNegocioException(
            'El usuario no cuenta con un perfil operativo asociado.',
            CodigoDeViolacion.ESTADO_INVALIDO,
          );
        }

        const centroNuevo = centroDestinoRecord
          ? {
              id: centroDestinoRecord.id,
              clave: centroDestinoRecord.clave,
              nombre: centroDestinoRecord.nombre,
            }
          : null;

        await this.personalRepo.reactivarUsuario(usuario.id, tx);

        if (centroDestinoId !== null) {
          await this.personalRepo.actualizarCentroPerfil(
            usuario.rol,
            usuario.perfilId,
            centroDestinoId,
            tx,
          );
          await this.personalRepo.abrirHistorialAsignacion(
            usuario.id,
            centroDestinoId,
            usuario.rol,
            ahora,
            motivoLimpio ?? 'Reactivación de cuenta',
            sesion.usuario_id,
            tx,
          );
        }

        await this.bitacora.registrarEvento(
          {
            evento: TipoEventoSeguridad.USUARIO_REACTIVADO,
            actorUsuarioId: sesion.usuario_id,
            objetivoUsuarioId: usuario.id,
            centroId: centroNuevo?.id ?? null,
            ipOrigen: meta.ipOrigen,
            userAgent: meta.userAgent,
            detalles: {
              rol: usuario.rol,
              centro_nuevo_id: centroNuevo?.id ?? null,
              centro_nuevo_clave: centroNuevo?.clave ?? null,
              motivo: motivoLimpio,
            },
          },
          tx,
        );

        return {
          usuario_id: usuario.id,
          estado: EstadoUsuario.ACTIVO,
          centro: centroNuevo,
          mensaje:
            centroNuevo !== null
              ? `Cuenta reactivada y asignada al centro ${centroNuevo.clave}.`
              : 'Cuenta reactivada sin Centro Universitario asignado.',
        };
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        await this.mapearErrorCentroOcupadoSiAplica(
          error,
          rolUsuario,
          usuarioId,
          centroDestinoId,
        );
      }

      throw error;
    }
  }

  async enviarRecuperacion(
    sesion: SesionUsuario,
    usuarioId: string,
    meta: PersonalRequestMeta,
  ): Promise<MensajeOperacionResponseDto> {
    const usuario = await this.queryRepo.buscarUsuarioPorId(usuarioId);
    if (!usuario) {
      throw new RecursoNoEncontradoException(
        'Usuario',
        usuarioId,
        sesion.usuario_id,
      );
    }

    if (sesion.rol === Roles.JEFA) {
      if (usuario.rol !== Roles.CONTRALOR && usuario.rol !== Roles.AUDITOR) {
        throw new ReglaNegocioException(
          'Una Jefa Titular solo puede asistir recuperación de cuentas CONTRALOR o AUDITOR.',
          CodigoDeViolacion.ROL_INVALIDO,
        );
      }

      const enJurisdiccion = await this.estaUsuarioEnJurisdiccionActor(
        sesion,
        usuario,
      );
      if (!enJurisdiccion) {
        throw new ReglaNegocioException(
          MENSAJE_ACCESO_DENEGADO_RECURSO,
          CodigoDeViolacion.ACCESO_DENEGADO,
        );
      }
    } else if (
      sesion.rol === Roles.CONTRALOR_GENERAL &&
      usuario.rol === Roles.CONTRALOR_GENERAL
    ) {
      throw new ReglaNegocioException(
        'No es posible enviar recuperación asistida a una cuenta CONTRALOR_GENERAL desde este módulo.',
        CodigoDeViolacion.ROL_INVALIDO,
      );
    }

    if (usuario.estado !== EstadoUsuario.ACTIVO) {
      throw new ReglaNegocioException(
        'No se puede enviar enlace de recuperación a una cuenta inhabilitada. Reactívala primero.',
        CodigoDeViolacion.ESTADO_INVALIDO,
      );
    }

    const ahora = new Date();
    const tokenRaw = generarTokenSeguro();
    const tokenHash = hashearTokenSha256(tokenRaw);
    const expiraEn = new Date(
      ahora.getTime() +
        this.personalConfig.passwordResetTtlMinutes * MS_POR_MINUTO_PERSONAL,
    );

    await this.unitOfWork.ejecutarTransaccion(async (tx) => {
      await this.personalRepo.invalidarTokensRecuperacionPendientes(
        usuario.id,
        ahora,
        tx,
      );
      await this.personalRepo.crearTokenRecuperacion(
        usuario.id,
        tokenHash,
        expiraEn,
        sesion.usuario_id,
        tx,
      );
      await this.bitacora.registrarEvento(
        {
          evento: TipoEventoSeguridad.RECUPERACION_SOLICITADA,
          actorUsuarioId: sesion.usuario_id,
          objetivoUsuarioId: usuario.id,
          centroId: usuario.centro?.id ?? null,
          ipOrigen: meta.ipOrigen,
          userAgent: meta.userAgent,
          detalles: { origen: 'ASISTIDO_JEFATURA' },
        },
        tx,
      );
    });

    // Fuera de la transacción; se propaga error explícito si falla SMTP
    await this.mailPort.enviarRecuperacionPassword({
      destinatario: usuario.correo,
      nombreCompleto: usuario.nombreCompleto,
      enlaceRestablecimiento: this.construirEnlaceRestablecimiento(tokenRaw),
      expiraEnMinutos: this.personalConfig.passwordResetTtlMinutes,
      asistidoPorJefatura: true,
    });

    return { mensaje: MENSAJE_RECUPERACION_ENVIADA };
  }

  async obtenerHistorialCentros(
    sesion: SesionUsuario,
    usuarioId: string,
  ): Promise<HistorialCentrosResponseDto> {
    const usuario = await this.queryRepo.buscarUsuarioPorId(usuarioId);
    if (!usuario) {
      throw new RecursoNoEncontradoException(
        'Usuario',
        usuarioId,
        sesion.usuario_id,
      );
    }

    const enJurisdiccion = await this.estaUsuarioEnJurisdiccionActor(
      sesion,
      usuario,
    );
    if (!enJurisdiccion) {
      throw new ReglaNegocioException(
        MENSAJE_ACCESO_DENEGADO_RECURSO,
        CodigoDeViolacion.ACCESO_DENEGADO,
      );
    }

    const historial =
      await this.queryRepo.obtenerHistorialCentrosDeUsuario(usuarioId);

    return this.mapper.toHistorialCentrosResponse({
      usuario: {
        id: usuario.id,
        nombreCompleto: usuario.nombreCompleto,
      },
      historial,
    });
  }
}
