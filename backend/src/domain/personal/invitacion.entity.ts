import {
  normalizarCorreo,
  validarDominioPermitido,
} from '@domain/auth/politica-credenciales.util';
import { CodigoDeViolacion } from '@domain/codigos/codigo-violado.enum';
import { ReglaNegocioException } from '@domain/excepciones/regla-negocio.exception';
import { Actor } from '@domain/roles/actor.interface';
import { Permisos } from '@domain/roles/permisos.enum';
import { Roles } from '@domain/roles/roles.enum';
import { validarPermisoDeDominio } from '@domain/shared/utils/autorizacion.utils';
import { EstadoInvitacion } from './estado-invitacion.enum';
import { AceptarInvitacionParams } from './interfaces/aceptar-invitacion-params.interface';
import { CrearInvitacionParams } from './interfaces/crear-invitacion-params.interface';
import { ReenviarInvitacionParams } from './interfaces/reenviar-invitacion-params.interface';

export const MIN_LONGITUD_NOMBRE_INVITADO = 3;
export const MAX_LONGITUD_NOMBRE_INVITADO = 150;

const ESTADOS_INVITACION_VALIDOS: ReadonlySet<EstadoInvitacion> = new Set([
  EstadoInvitacion.PENDIENTE,
  EstadoInvitacion.ACEPTADA,
  EstadoInvitacion.REVOCADA,
  EstadoInvitacion.EXPIRADA,
]);

const ROLES_INVITABLES: ReadonlySet<Roles> = new Set([
  Roles.JEFA,
  Roles.CONTRALOR,
  Roles.AUDITOR,
]);

function validarFechaValida(fecha: Date, etiqueta: string): Date {
  if (!(fecha instanceof Date) || Number.isNaN(fecha.getTime())) {
    throw new ReglaNegocioException(
      `La fecha '${etiqueta}' de la invitación no es válida.`,
      CodigoDeViolacion.FECHA_INVALIDA,
    );
  }

  return new Date(fecha.getTime());
}

/**
 * Representa una invitación privada de registro (InvitacionUsuario) como
 * entidad inmutable. Todas las transiciones válidas devuelven una nueva
 * instancia preservando los estados terminales sin mutación.
 */
export class InvitacionEntity {
  private readonly id: string;
  private readonly correo: string;
  private readonly nombreCompleto: string;
  private readonly rol: Roles;
  private readonly centroId: string | null;
  private readonly estado: EstadoInvitacion;
  private readonly tokenHash: string;
  private readonly expiraEn: Date;
  private readonly invitadoPorUsuarioId: string;
  private readonly usuarioCreadoId: string | null;
  private readonly fechaCreacion: Date;
  private readonly fechaAceptacion: Date | null;
  private readonly fechaRevocacion: Date | null;

  constructor(
    id: string,
    correo: string,
    nombreCompleto: string,
    rol: Roles,
    centroId: string | null,
    estado: EstadoInvitacion,
    tokenHash: string,
    expiraEn: Date,
    invitadoPorUsuarioId: string,
    usuarioCreadoId: string | null = null,
    fechaCreacion: Date = new Date(),
    fechaAceptacion: Date | null = null,
    fechaRevocacion: Date | null = null,
  ) {
    if (
      !id.trim() ||
      !correo.trim() ||
      !nombreCompleto.trim() ||
      !tokenHash.trim() ||
      !invitadoPorUsuarioId.trim()
    ) {
      throw new ReglaNegocioException(
        'La invitación requiere identificadores, correo, nombre y hash de token válidos.',
        CodigoDeViolacion.DATOS_INSUFICIENTES,
      );
    }

    if (!ESTADOS_INVITACION_VALIDOS.has(estado)) {
      throw new ReglaNegocioException(
        `El estado de invitación '${String(estado)}' no es válido en el dominio.`,
        CodigoDeViolacion.ESTADO_INVALIDO,
      );
    }

    if (!ROLES_INVITABLES.has(rol)) {
      throw new ReglaNegocioException(
        `El rol '${String(rol)}' no puede incorporarse mediante invitación.`,
        CodigoDeViolacion.ROL_INVALIDO,
      );
    }

    if (rol === Roles.JEFA && centroId !== null) {
      throw new ReglaNegocioException(
        'Una invitación para el rol JEFA no puede tener un centro asignado al momento de emitirse.',
        CodigoDeViolacion.DATOS_INSUFICIENTES,
      );
    }

    const expiraEnCopia = validarFechaValida(expiraEn, 'expiraEn');
    const fechaCreacionCopia = validarFechaValida(
      fechaCreacion,
      'fechaCreacion',
    );
    const fechaAceptacionCopia =
      fechaAceptacion !== null
        ? validarFechaValida(fechaAceptacion, 'fechaAceptacion')
        : null;
    const fechaRevocacionCopia =
      fechaRevocacion !== null
        ? validarFechaValida(fechaRevocacion, 'fechaRevocacion')
        : null;

    if (estado === EstadoInvitacion.ACEPTADA) {
      if (
        usuarioCreadoId === null ||
        !usuarioCreadoId.trim() ||
        fechaAceptacionCopia === null ||
        fechaRevocacionCopia !== null
      ) {
        throw new ReglaNegocioException(
          'Una invitación ACEPTADA requiere usuarioCreadoId y fechaAceptacion, y no puede tener fechaRevocacion.',
          CodigoDeViolacion.ESTADO_INVALIDO,
        );
      }
    } else if (estado === EstadoInvitacion.REVOCADA) {
      if (
        fechaRevocacionCopia === null ||
        usuarioCreadoId !== null ||
        fechaAceptacionCopia !== null
      ) {
        throw new ReglaNegocioException(
          'Una invitación REVOCADA requiere fechaRevocacion y no puede estar asociada a una aceptación.',
          CodigoDeViolacion.ESTADO_INVALIDO,
        );
      }
    } else if (
      usuarioCreadoId !== null ||
      fechaAceptacionCopia !== null ||
      fechaRevocacionCopia !== null
    ) {
      throw new ReglaNegocioException(
        `Una invitación en estado ${estado} no puede tener datos de aceptación ni revocación.`,
        CodigoDeViolacion.ESTADO_INVALIDO,
      );
    }

    this.id = id.trim();
    this.correo = correo.trim().toLowerCase();
    this.nombreCompleto = nombreCompleto.trim();
    this.rol = rol;
    this.centroId = centroId !== null ? centroId.trim() : null;
    this.estado = estado;
    this.tokenHash = tokenHash.trim();
    this.expiraEn = expiraEnCopia;
    this.invitadoPorUsuarioId = invitadoPorUsuarioId.trim();
    this.usuarioCreadoId =
      usuarioCreadoId !== null ? usuarioCreadoId.trim() : null;
    this.fechaCreacion = fechaCreacionCopia;
    this.fechaAceptacion = fechaAceptacionCopia;
    this.fechaRevocacion = fechaRevocacionCopia;
  }

  /**
   * Valida la jerarquía organizacional para emitir una invitación según el
   * rol del emisor y su jurisdicción sobre el centro destino.
   */
  public static validarJerarquiaEmision(
    actor: Actor,
    rolInvitado: Roles,
    centroId: string | null,
    centroEnJurisdiccionActor?: boolean,
  ): void {
    validarPermisoDeDominio(
      actor,
      Permisos.GESTIONAR_PERSONAL_JURISDICCION,
      'emitir una invitación',
    );

    if (!ROLES_INVITABLES.has(rolInvitado)) {
      throw new ReglaNegocioException(
        `El rol '${String(rolInvitado)}' no puede crearse mediante invitación.`,
        CodigoDeViolacion.ROL_INVALIDO,
      );
    }

    if (actor.rol === Roles.JEFA) {
      if (rolInvitado === Roles.JEFA) {
        throw new ReglaNegocioException(
          'Una Jefa Titular solo puede invitar usuarios con rol CONTRALOR o AUDITOR.',
          CodigoDeViolacion.ROL_INVALIDO,
        );
      }

      if (centroId !== null && centroEnJurisdiccionActor === false) {
        throw new ReglaNegocioException(
          'No tienes jurisdicción sobre el Centro Universitario seleccionado para emitir esta invitación.',
          CodigoDeViolacion.ACCESO_DENEGADO,
        );
      }

      return;
    }

    if (actor.rol === Roles.CONTRALOR_GENERAL) {
      if (rolInvitado === Roles.JEFA && centroId !== null) {
        throw new ReglaNegocioException(
          'Una invitación para el rol JEFA no debe incluir centro_id al momento de emitirse.',
          CodigoDeViolacion.DATOS_INSUFICIENTES,
        );
      }

      return;
    }

    throw new ReglaNegocioException(
      `El rol ${actor.rol} no está autorizado para emitir invitaciones.`,
      CodigoDeViolacion.ROL_INVALIDO,
    );
  }

  /**
   * Crea una nueva invitación en estado PENDIENTE aplicando normalización de
   * correo, política de dominios, jerarquía de roles y vigencia futura.
   */
  public static crearNueva(params: CrearInvitacionParams): InvitacionEntity {
    const centroNormalizado =
      params.centroId !== null && params.centroId.trim().length > 0
        ? params.centroId.trim()
        : null;

    InvitacionEntity.validarJerarquiaEmision(
      params.actor,
      params.rol,
      centroNormalizado,
      params.centroEnJurisdiccionActor,
    );

    const nombreLimpio = params.nombreCompleto.trim();
    if (
      nombreLimpio.length < MIN_LONGITUD_NOMBRE_INVITADO ||
      nombreLimpio.length > MAX_LONGITUD_NOMBRE_INVITADO
    ) {
      throw new ReglaNegocioException(
        `El nombre completo debe tener entre ${MIN_LONGITUD_NOMBRE_INVITADO} y ${MAX_LONGITUD_NOMBRE_INVITADO} caracteres.`,
        CodigoDeViolacion.DATOS_INSUFICIENTES,
      );
    }

    const correoNormalizado = normalizarCorreo(params.correo);
    validarDominioPermitido(correoNormalizado, params.dominiosPermitidos);

    const fechaCreacion = validarFechaValida(
      params.fechaCreacion ?? new Date(),
      'fechaCreacion',
    );
    const expiraEn = validarFechaValida(params.expiraEn, 'expiraEn');

    if (expiraEn.getTime() <= fechaCreacion.getTime()) {
      throw new ReglaNegocioException(
        'La fecha de expiración de la invitación debe ser posterior a la fecha de creación.',
        CodigoDeViolacion.FECHA_INVALIDA,
      );
    }

    return new InvitacionEntity(
      params.id,
      correoNormalizado,
      nombreLimpio,
      params.rol,
      centroNormalizado,
      EstadoInvitacion.PENDIENTE,
      params.tokenHash,
      expiraEn,
      params.invitadoPorUsuarioId,
      null,
      fechaCreacion,
      null,
      null,
    );
  }

  /**
   * Valida que el token pueda ser pre-validado o aceptado por el invitado.
   * Responde TOKEN_INVALIDO_O_EXPIRADO (401) ante cualquier estado no usable.
   */
  public validarVigenciaParaUso(ahora: Date = new Date()): void {
    const fechaReferencia = validarFechaValida(ahora, 'ahora');

    if (
      this.estado !== EstadoInvitacion.PENDIENTE ||
      this.estaExpirada(fechaReferencia)
    ) {
      throw new ReglaNegocioException(
        'El enlace de invitación es inválido, ha expirado o ya fue utilizado.',
        CodigoDeViolacion.TOKEN_INVALIDO_O_EXPIRADO,
      );
    }
  }

  /**
   * Rota el tokenHash y extiende la expiración de una invitación PENDIENTE
   * no expirada. Devuelve una nueva instancia sin mutar la actual.
   */
  public reenviar(params: ReenviarInvitacionParams): InvitacionEntity {
    const ahora = validarFechaValida(params.ahora ?? new Date(), 'ahora');

    if (this.estado !== EstadoInvitacion.PENDIENTE) {
      throw new ReglaNegocioException(
        `Solo se puede reenviar una invitación en estado PENDIENTE (estado actual: ${this.estado}).`,
        CodigoDeViolacion.ESTADO_INVALIDO,
      );
    }

    if (this.estaExpirada(ahora)) {
      throw new ReglaNegocioException(
        'No se puede reenviar una invitación cuya vigencia ya expiró. Revócala y emite una nueva.',
        CodigoDeViolacion.ESTADO_INVALIDO,
      );
    }

    const nuevoHash = params.nuevoTokenHash.trim();
    if (!nuevoHash) {
      throw new ReglaNegocioException(
        'El reenvío requiere un nuevo hash de token válido.',
        CodigoDeViolacion.DATOS_INSUFICIENTES,
      );
    }

    if (nuevoHash === this.tokenHash) {
      throw new ReglaNegocioException(
        'El reenvío de una invitación debe rotar el token hacia un hash distinto al actual.',
        CodigoDeViolacion.ESTADO_INVALIDO,
      );
    }

    const nuevaExpiracion = validarFechaValida(
      params.nuevaExpiracion,
      'nuevaExpiracion',
    );

    if (nuevaExpiracion.getTime() <= ahora.getTime()) {
      throw new ReglaNegocioException(
        'La nueva fecha de expiración debe ser posterior al momento del reenvío.',
        CodigoDeViolacion.FECHA_INVALIDA,
      );
    }

    return new InvitacionEntity(
      this.id,
      this.correo,
      this.nombreCompleto,
      this.rol,
      this.centroId,
      EstadoInvitacion.PENDIENTE,
      nuevoHash,
      nuevaExpiracion,
      this.invitadoPorUsuarioId,
      null,
      this.fechaCreacion,
      null,
      null,
    );
  }

  /**
   * Revoca de forma definitiva una invitación en estado PENDIENTE, incluso si
   * su fecha ya venció antes de la ejecución del Garbage Collector, para
   * liberar el índice único parcial por correo.
   */
  public revocar(ahora: Date = new Date()): InvitacionEntity {
    const fechaRevocacion = validarFechaValida(ahora, 'ahora');

    if (this.estado !== EstadoInvitacion.PENDIENTE) {
      throw new ReglaNegocioException(
        `Solo se puede revocar una invitación en estado PENDIENTE (estado actual: ${this.estado}).`,
        CodigoDeViolacion.ESTADO_INVALIDO,
      );
    }

    return new InvitacionEntity(
      this.id,
      this.correo,
      this.nombreCompleto,
      this.rol,
      this.centroId,
      EstadoInvitacion.REVOCADA,
      this.tokenHash,
      this.expiraEn,
      this.invitadoPorUsuarioId,
      null,
      this.fechaCreacion,
      null,
      fechaRevocacion,
    );
  }

  /**
   * Acepta de forma definitiva una invitación PENDIENTE y vigente asociándola
   * al Usuario recién creado.
   */
  public aceptar(params: AceptarInvitacionParams): InvitacionEntity {
    const fechaAceptacion = validarFechaValida(
      params.ahora ?? new Date(),
      'ahora',
    );

    this.validarVigenciaParaUso(fechaAceptacion);

    const usuarioIdLimpio = params.usuarioCreadoId.trim();
    if (!usuarioIdLimpio) {
      throw new ReglaNegocioException(
        'Se requiere el identificador del usuario creado para aceptar la invitación.',
        CodigoDeViolacion.DATOS_INSUFICIENTES,
      );
    }

    return new InvitacionEntity(
      this.id,
      this.correo,
      this.nombreCompleto,
      this.rol,
      this.centroId,
      EstadoInvitacion.ACEPTADA,
      this.tokenHash,
      this.expiraEn,
      this.invitadoPorUsuarioId,
      usuarioIdLimpio,
      this.fechaCreacion,
      fechaAceptacion,
      null,
    );
  }

  /**
   * Transiciona una invitación PENDIENTE cuya vigencia ya venció al estado
   * terminal EXPIRADA (usado por el Garbage Collector).
   */
  public marcarExpirada(ahora: Date = new Date()): InvitacionEntity {
    const fechaReferencia = validarFechaValida(ahora, 'ahora');

    if (this.estado !== EstadoInvitacion.PENDIENTE) {
      throw new ReglaNegocioException(
        `Solo se puede marcar como EXPIRADA una invitación en estado PENDIENTE (estado actual: ${this.estado}).`,
        CodigoDeViolacion.ESTADO_INVALIDO,
      );
    }

    if (this.expiraEn.getTime() > fechaReferencia.getTime()) {
      throw new ReglaNegocioException(
        'La invitación aún no ha alcanzado su fecha de expiración.',
        CodigoDeViolacion.FECHA_INVALIDA,
      );
    }

    return new InvitacionEntity(
      this.id,
      this.correo,
      this.nombreCompleto,
      this.rol,
      this.centroId,
      EstadoInvitacion.EXPIRADA,
      this.tokenHash,
      this.expiraEn,
      this.invitadoPorUsuarioId,
      null,
      this.fechaCreacion,
      null,
      null,
    );
  }

  public estaExpirada(ahora: Date = new Date()): boolean {
    const fechaReferencia = validarFechaValida(ahora, 'ahora');
    return (
      this.estado === EstadoInvitacion.EXPIRADA ||
      this.expiraEn.getTime() <= fechaReferencia.getTime()
    );
  }

  public estaPendiente(): boolean {
    return this.estado === EstadoInvitacion.PENDIENTE;
  }

  public estaAceptada(): boolean {
    return this.estado === EstadoInvitacion.ACEPTADA;
  }

  public estaRevocada(): boolean {
    return this.estado === EstadoInvitacion.REVOCADA;
  }

  public getId(): string {
    return this.id;
  }

  public getCorreo(): string {
    return this.correo;
  }

  public getNombreCompleto(): string {
    return this.nombreCompleto;
  }

  public getRol(): Roles {
    return this.rol;
  }

  public getCentroId(): string | null {
    return this.centroId;
  }

  public getEstado(): EstadoInvitacion {
    return this.estado;
  }

  public getTokenHash(): string {
    return this.tokenHash;
  }

  public getExpiraEn(): Date {
    return new Date(this.expiraEn.getTime());
  }

  public getInvitadoPorUsuarioId(): string {
    return this.invitadoPorUsuarioId;
  }

  public getUsuarioCreadoId(): string | null {
    return this.usuarioCreadoId;
  }

  public getFechaCreacion(): Date {
    return new Date(this.fechaCreacion.getTime());
  }

  public getFechaAceptacion(): Date | null {
    return this.fechaAceptacion !== null
      ? new Date(this.fechaAceptacion.getTime())
      : null;
  }

  public getFechaRevocacion(): Date | null {
    return this.fechaRevocacion !== null
      ? new Date(this.fechaRevocacion.getTime())
      : null;
  }
}
