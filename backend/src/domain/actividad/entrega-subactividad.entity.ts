import { CodigoDeViolacion } from '@domain/codigos/codigo-violado.enum';
import { ReglaNegocioException } from '@domain/excepciones/regla-negocio.exception';
import { EstadosDictamen } from './estados-dictamen.enum';
import { ObservacionEntity } from './observacion.entity';

export interface MarcarEntregaDevueltaParams {
  dictaminadoPorUsuarioId: string;
  comentarioDictamen: string | null;
  observaciones: ObservacionEntity[];
  fechaDictamen?: Date;
}

export interface MarcarEntregaAprobadaParams {
  dictaminadoPorUsuarioId: string;
  comentarioDictamen: string | null;
  autorizadaConPendientes: boolean;
  observaciones: ObservacionEntity[];
  fechaDictamen?: Date;
}

const MIN_JUSTIFICACION_SALVEDADES = 15;

export class EntregaSubActividadEntity {
  constructor(
    private readonly id: string,
    private readonly subActividadId: string,
    private readonly version: number,
    private estadoDictamen: EstadosDictamen = EstadosDictamen.EN_REVISION,
    private readonly comentariosEntrega: string | null = null,
    private readonly fechaEnvio: Date = new Date(),
    private fechaDictamen: Date | null = null,
    private comentarioDictamen: string | null = null,
    private autorizadaConPendientes: boolean = false,
    private dictaminadoPorUsuarioId: string | null = null,
    private observaciones: ObservacionEntity[] = [],
    private readonly enviadoPorUsuarioId: string | null = null,
  ) {}

  public getId(): string {
    return this.id;
  }

  public getSubActividadId(): string {
    return this.subActividadId;
  }

  public getVersion(): number {
    return this.version;
  }

  public getEstadoDictamen(): EstadosDictamen {
    return this.estadoDictamen;
  }

  public getComentariosEntrega(): string | null {
    return this.comentariosEntrega;
  }

  public getFechaEnvio(): Date {
    return this.fechaEnvio;
  }

  public getFechaDictamen(): Date | null {
    return this.fechaDictamen;
  }

  public getComentarioDictamen(): string | null {
    return this.comentarioDictamen;
  }

  public getAutorizadaConPendientes(): boolean {
    return this.autorizadaConPendientes;
  }

  public getDictaminadoPorUsuarioId(): string | null {
    return this.dictaminadoPorUsuarioId;
  }

  public getEnviadoPorUsuarioId(): string | null {
    return this.enviadoPorUsuarioId;
  }

  public getObservaciones(): ObservacionEntity[] {
    return [...this.observaciones];
  }

  public estaEnRevision(): boolean {
    return this.estadoDictamen === EstadosDictamen.EN_REVISION;
  }

  public estaDictaminada(): boolean {
    return this.estadoDictamen !== EstadosDictamen.EN_REVISION;
  }

  /**
   * Registra la devolución de la entrega con el snapshot completo de observaciones.
   */
  public marcarDevuelta(params: MarcarEntregaDevueltaParams): void {
    if (!this.estaEnRevision()) {
      throw new ReglaNegocioException(
        'La entrega especificada ya fue dictaminada o no corresponde a la versión activa en revisión.',
        CodigoDeViolacion.CONFLICTO_CONCURRENCIA,
      );
    }

    if (!params.observaciones.some((obs) => obs.estaAbierta())) {
      throw new ReglaNegocioException(
        'Para devolver la entrega debe existir al menos 1 observación o recomendación abierta.',
        CodigoDeViolacion.DATOS_INSUFICIENTES,
      );
    }

    this.estadoDictamen = EstadosDictamen.DEVUELTA_CON_OBSERVACIONES;
    this.comentarioDictamen = params.comentarioDictamen;
    this.autorizadaConPendientes = false;
    this.dictaminadoPorUsuarioId = params.dictaminadoPorUsuarioId;
    this.fechaDictamen = params.fechaDictamen ?? new Date();
    this.observaciones = [...params.observaciones];
  }

  /**
   * Registra la aprobación de la entrega (limpia o con salvedades).
   */
  public marcarAprobada(params: MarcarEntregaAprobadaParams): void {
    if (!this.estaEnRevision()) {
      throw new ReglaNegocioException(
        'La entrega especificada ya fue dictaminada o no corresponde a la versión activa en revisión.',
        CodigoDeViolacion.CONFLICTO_CONCURRENCIA,
      );
    }

    const tieneAbiertas = params.observaciones.some((obs) => obs.estaAbierta());
    if (tieneAbiertas && !params.autorizadaConPendientes) {
      throw new ReglaNegocioException(
        'No se puede aprobar sin confirmar explícitamente el cierre con salvedades.',
        CodigoDeViolacion.CONFIRMACION_SALVEDADES_REQUERIDA,
      );
    }

    if (
      params.autorizadaConPendientes &&
      (!params.comentarioDictamen ||
        params.comentarioDictamen.trim().length < MIN_JUSTIFICACION_SALVEDADES)
    ) {
      throw new ReglaNegocioException(
        `Al autorizar con hallazgos pendientes debes redactar una justificación (comentario_dictamen) de al menos ${MIN_JUSTIFICACION_SALVEDADES} caracteres.`,
        CodigoDeViolacion.DATOS_INSUFICIENTES,
      );
    }

    this.estadoDictamen = EstadosDictamen.APROBADA;
    this.comentarioDictamen = params.comentarioDictamen;
    this.autorizadaConPendientes = params.autorizadaConPendientes;
    this.dictaminadoPorUsuarioId = params.dictaminadoPorUsuarioId;
    this.fechaDictamen = params.fechaDictamen ?? new Date();
    this.observaciones = [...params.observaciones];
  }
}
