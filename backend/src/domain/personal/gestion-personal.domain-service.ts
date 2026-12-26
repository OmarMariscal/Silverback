import { CodigoDeViolacion } from '@domain/codigos/codigo-violado.enum';
import { ReglaNegocioException } from '@domain/excepciones/regla-negocio.exception';
import { Actor } from '@domain/roles/actor.interface';
import { Permisos } from '@domain/roles/permisos.enum';
import { Roles } from '@domain/roles/roles.enum';
import { validarPermisoDeDominio } from '@domain/shared/utils/autorizacion.utils';
import { EstadoUsuario } from './estado-usuario.enum';
import { CentroDestinoGestion } from './interfaces/centro-destino-gestion.interface';
import { SujetoGestionPersonal } from './interfaces/sujeto-gestion-personal.interface';
import { ValidarInhabilitacionParams } from './interfaces/validar-inhabilitacion-params.interface';
import { ValidarIntercambioParams } from './interfaces/validar-intercambio-params.interface';
import { ValidarReactivacionParams } from './interfaces/validar-reactivacion-params.interface';
import { ValidarTrasladoParams } from './interfaces/validar-traslado-params.interface';

export const MIN_LONGITUD_MOTIVO_BAJA = 10;
export const MAX_LONGITUD_MOTIVO_BAJA = 1000;
export const MAX_LONGITUD_MOTIVO_GESTION = 500;

const ROLES_GESTIONABLES: ReadonlySet<Roles> = new Set([
  Roles.CONTRALOR,
  Roles.AUDITOR,
]);

/**
 * Servicio de dominio puro para invariantes de gestión de personal operativo:
 * traslados/asignaciones, intercambio bienal A <-> B, bajas lógicas y
 * reactivaciones bajo aislamiento Multi-Jefa.
 */
export class GestionPersonalDomainService {
  private static validarRolGestionable(rol: Roles, accion: string): void {
    if (!ROLES_GESTIONABLES.has(rol)) {
      throw new ReglaNegocioException(
        `No es posible ${accion} a un usuario con rol ${rol}. Solo aplica para CONTRALOR o AUDITOR.`,
        CodigoDeViolacion.ROL_INVALIDO,
      );
    }
  }

  private static validarJurisdiccionSobreUsuario(
    actor: Actor,
    sujeto: SujetoGestionPersonal,
  ): void {
    if (actor.rol === Roles.JEFA && !sujeto.enJurisdiccionActor) {
      throw new ReglaNegocioException(
        'No tienes jurisdicción sobre el usuario solicitado.',
        CodigoDeViolacion.ACCESO_DENEGADO,
      );
    }
  }

  private static validarMotivoOpcional(motivo?: string | null): string | null {
    if (motivo === undefined || motivo === null) {
      return null;
    }

    const limpio = motivo.trim();
    if (limpio.length === 0) {
      return null;
    }

    if (limpio.length > MAX_LONGITUD_MOTIVO_GESTION) {
      throw new ReglaNegocioException(
        `El motivo no puede exceder ${MAX_LONGITUD_MOTIVO_GESTION} caracteres.`,
        CodigoDeViolacion.DATOS_INSUFICIENTES,
      );
    }

    return limpio;
  }

  private static validarCentroDestino(
    actor: Actor,
    rolUsuario: Roles,
    centroDestino: CentroDestinoGestion,
    usuarioIdActual?: string,
  ): void {
    if (actor.rol === Roles.JEFA && !centroDestino.enJurisdiccionActor) {
      throw new ReglaNegocioException(
        'No tienes jurisdicción sobre el Centro Universitario destino.',
        CodigoDeViolacion.ACCESO_DENEGADO,
      );
    }

    if (!centroDestino.activo) {
      throw new ReglaNegocioException(
        `El centro ${centroDestino.clave} se encuentra inactivo y no admite nuevas asignaciones.`,
        CodigoDeViolacion.ESTADO_INVALIDO,
      );
    }

    if (rolUsuario === Roles.CONTRALOR) {
      GestionPersonalDomainService.validarCentroDisponibleParaContralor(
        centroDestino,
        usuarioIdActual,
      );
    }
  }

  /**
   * Valida que un Centro Universitario no tenga otro Contralor Titular activo
   * antes de asignar, reactivar o aceptar una invitación de CONTRALOR.
   */
  public static validarCentroDisponibleParaContralor(
    centro: CentroDestinoGestion,
    usuarioIdActual?: string,
  ): void {
    if (
      centro.contralorActivoUsuarioId !== null &&
      centro.contralorActivoUsuarioId !== usuarioIdActual
    ) {
      throw new ReglaNegocioException(
        `El centro ${centro.clave} ya cuenta con un Contralor Titular activo.`,
        CodigoDeViolacion.CENTRO_CON_CONTRALOR_ACTIVO,
        {
          centro_id: centro.centroId,
          centro_clave: centro.clave,
          contralor_actual_nombre:
            centro.contralorActivoNombre ?? 'Titular asignado',
        },
      );
    }
  }

  /**
   * Valida asignación (null -> C), traslado (C1 -> C2) o desasignación
   * (C1 -> null) para un Contralor o Auditor activo.
   */
  public static validarTraslado(params: ValidarTrasladoParams): string | null {
    validarPermisoDeDominio(
      params.actor,
      Permisos.GESTIONAR_PERSONAL_JURISDICCION,
      'trasladar o reasignar personal',
    );

    GestionPersonalDomainService.validarRolGestionable(
      params.usuario.rol,
      'trasladar o reasignar',
    );
    GestionPersonalDomainService.validarJurisdiccionSobreUsuario(
      params.actor,
      params.usuario,
    );

    if (params.usuario.estado !== EstadoUsuario.ACTIVO) {
      throw new ReglaNegocioException(
        'No se puede cambiar el centro de un usuario inhabilitado. Reactívalo primero.',
        CodigoDeViolacion.ESTADO_INVALIDO,
      );
    }

    const centroDestinoId = params.centroDestino?.centroId ?? null;
    if (centroDestinoId === params.usuario.centroId) {
      throw new ReglaNegocioException(
        centroDestinoId === null
          ? 'El usuario ya se encuentra sin Centro Universitario asignado.'
          : 'El usuario ya se encuentra adscrito al Centro Universitario indicado.',
        CodigoDeViolacion.ESTADO_INVALIDO,
      );
    }

    if (params.centroDestino !== null) {
      GestionPersonalDomainService.validarCentroDestino(
        params.actor,
        params.usuario.rol,
        params.centroDestino,
        params.usuario.usuarioId,
      );
    }

    return GestionPersonalDomainService.validarMotivoOpcional(params.motivo);
  }

  /**
   * Valida el intercambio bienal atómico A <-> B entre dos Contralores
   * Titulares activos con planteles distintos bajo jurisdicción del actor.
   */
  public static validarIntercambio(
    params: ValidarIntercambioParams,
  ): string | null {
    validarPermisoDeDominio(
      params.actor,
      Permisos.GESTIONAR_PERSONAL_JURISDICCION,
      'intercambiar Contralores Titulares',
    );

    const { actor, contralorA, contralorB } = params;

    if (contralorA.usuarioId === contralorB.usuarioId) {
      throw new ReglaNegocioException(
        'No es posible intercambiar un Contralor consigo mismo.',
        CodigoDeViolacion.ESTADO_INVALIDO,
      );
    }

    if (
      contralorA.rol !== Roles.CONTRALOR ||
      contralorB.rol !== Roles.CONTRALOR
    ) {
      throw new ReglaNegocioException(
        'El intercambio directo A <-> B solo aplica entre dos usuarios con rol CONTRALOR.',
        CodigoDeViolacion.ROL_INVALIDO,
      );
    }

    GestionPersonalDomainService.validarJurisdiccionSobreUsuario(
      actor,
      contralorA,
    );
    GestionPersonalDomainService.validarJurisdiccionSobreUsuario(
      actor,
      contralorB,
    );

    if (
      contralorA.estado !== EstadoUsuario.ACTIVO ||
      contralorB.estado !== EstadoUsuario.ACTIVO
    ) {
      throw new ReglaNegocioException(
        'Ambos Contralores deben encontrarse en estado ACTIVO para realizar el intercambio.',
        CodigoDeViolacion.ESTADO_INVALIDO,
      );
    }

    if (contralorA.centroId === null || contralorB.centroId === null) {
      throw new ReglaNegocioException(
        'Ambos Contralores deben tener un Centro Universitario asignado para ejecutar el intercambio.',
        CodigoDeViolacion.ESTADO_INVALIDO,
      );
    }

    if (contralorA.centroId === contralorB.centroId) {
      throw new ReglaNegocioException(
        'Ambos Contralores deben pertenecer a Centros Universitarios distintos.',
        CodigoDeViolacion.ESTADO_INVALIDO,
      );
    }

    return GestionPersonalDomainService.validarMotivoOpcional(params.motivo);
  }

  /**
   * Valida la baja lógica auditable de un Contralor o Auditor activo y
   * devuelve el motivo_baja recortado.
   */
  public static validarInhabilitacion(
    params: ValidarInhabilitacionParams,
  ): string {
    validarPermisoDeDominio(
      params.actor,
      Permisos.GESTIONAR_PERSONAL_JURISDICCION,
      'inhabilitar personal',
    );

    if (
      params.actorUsuarioId !== undefined &&
      params.actorUsuarioId.trim() === params.usuario.usuarioId
    ) {
      throw new ReglaNegocioException(
        'No es posible inhabilitar tu propia cuenta.',
        CodigoDeViolacion.ESTADO_INVALIDO,
      );
    }

    GestionPersonalDomainService.validarRolGestionable(
      params.usuario.rol,
      'inhabilitar',
    );
    GestionPersonalDomainService.validarJurisdiccionSobreUsuario(
      params.actor,
      params.usuario,
    );

    if (params.usuario.estado !== EstadoUsuario.ACTIVO) {
      throw new ReglaNegocioException(
        'La cuenta del usuario ya se encuentra inhabilitada.',
        CodigoDeViolacion.ESTADO_INVALIDO,
      );
    }

    const motivoLimpio = params.motivoBaja.trim();
    if (motivoLimpio.length < MIN_LONGITUD_MOTIVO_BAJA) {
      throw new ReglaNegocioException(
        `El motivo de baja debe tener al menos ${MIN_LONGITUD_MOTIVO_BAJA} caracteres.`,
        CodigoDeViolacion.DATOS_INSUFICIENTES,
      );
    }

    if (motivoLimpio.length > MAX_LONGITUD_MOTIVO_BAJA) {
      throw new ReglaNegocioException(
        `El motivo de baja no puede exceder ${MAX_LONGITUD_MOTIVO_BAJA} caracteres.`,
        CodigoDeViolacion.DATOS_INSUFICIENTES,
      );
    }

    return motivoLimpio;
  }

  /**
   * Valida la reactivación de un Contralor o Auditor inhabilitado con
   * asignación opcional de Centro Universitario.
   */
  public static validarReactivacion(
    params: ValidarReactivacionParams,
  ): string | null {
    validarPermisoDeDominio(
      params.actor,
      Permisos.GESTIONAR_PERSONAL_JURISDICCION,
      'reactivar personal',
    );

    GestionPersonalDomainService.validarRolGestionable(
      params.usuario.rol,
      'reactivar',
    );
    GestionPersonalDomainService.validarJurisdiccionSobreUsuario(
      params.actor,
      params.usuario,
    );

    if (params.usuario.estado !== EstadoUsuario.INACTIVO) {
      throw new ReglaNegocioException(
        'La cuenta del usuario ya se encuentra activa.',
        CodigoDeViolacion.ESTADO_INVALIDO,
      );
    }

    if (params.centroDestino !== null) {
      GestionPersonalDomainService.validarCentroDestino(
        params.actor,
        params.usuario.rol,
        params.centroDestino,
        params.usuario.usuarioId,
      );
    }

    return GestionPersonalDomainService.validarMotivoOpcional(params.motivo);
  }
}
