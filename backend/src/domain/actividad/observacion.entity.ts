import { CodigoDeViolacion } from '@domain/codigos/codigo-violado.enum';
import { ReglaNegocioException } from '@domain/excepciones/regla-negocio.exception';
import { EstadosSolvencia } from './estados-solvencia.enum';

export const MIN_LONGITUD_DESCRIPCION_OBSERVACION = 5;
export const MAX_LONGITUD_DESCRIPCION_OBSERVACION = 2000;

export interface CrearNuevaObservacionParams {
  id: string;
  entregaId: string;
  numeroSecuencia: number;
  descripcion: string;
  estadoSolvencia: EstadosSolvencia;
  versionActual: number;
}

export interface EvolucionarObservacionParams {
  observacionId: string;
  nuevaEntregaId: string;
  versionActual: number;
  nuevaDescripcion: string;
  nuevoEstadoSolvencia: EstadosSolvencia;
}

const ESTADOS_SOLVENCIA_EVALUACION: ReadonlySet<EstadosSolvencia> = new Set([
  EstadosSolvencia.NO_SOLVENTADA,
  EstadosSolvencia.PARCIALMENTE_SOLVENTADA,
  EstadosSolvencia.SOLVENTADA,
]);

/**
 * Representa un hallazgo formal (Observación o Recomendación) dentro del
 * snapshot inmutable de una EntregaSubActividad.
 */
export class ObservacionEntity {
  constructor(
    private readonly id: string,
    private readonly entregaId: string,
    private readonly numeroSecuencia: number,
    private readonly descripcion: string,
    private readonly estadoSolvencia: EstadosSolvencia = EstadosSolvencia.NO_SOLVENTADA,
    private readonly versionOrigen: number = 1,
    private readonly versionSolventada: number | null = null,
  ) {
    if (!id.trim() || !entregaId.trim()) {
      throw new ReglaNegocioException(
        'La observación requiere identificadores válidos de observación y entrega.',
        CodigoDeViolacion.DATOS_INSUFICIENTES,
      );
    }

    if (!Number.isInteger(numeroSecuencia) || numeroSecuencia < 1) {
      throw new ReglaNegocioException(
        `El número de secuencia de la observación debe ser un entero positivo (recibido: ${numeroSecuencia}).`,
        CodigoDeViolacion.DATOS_INSUFICIENTES,
      );
    }

    if (!Number.isInteger(versionOrigen) || versionOrigen < 1) {
      throw new ReglaNegocioException(
        `La versión de origen debe ser un entero positivo (recibido: ${versionOrigen}).`,
        CodigoDeViolacion.DATOS_INSUFICIENTES,
      );
    }

    if (
      versionSolventada !== null &&
      (!Number.isInteger(versionSolventada) ||
        versionSolventada < versionOrigen)
    ) {
      throw new ReglaNegocioException(
        `La versión solventada (${versionSolventada}) no puede ser menor a la versión de origen (${versionOrigen}).`,
        CodigoDeViolacion.DATOS_INSUFICIENTES,
      );
    }

    if (!ESTADOS_SOLVENCIA_EVALUACION.has(estadoSolvencia)) {
      throw new ReglaNegocioException(
        `El estado de solvencia '${String(estadoSolvencia)}' no es válido en el dominio.`,
        CodigoDeViolacion.DATOS_INSUFICIENTES,
      );
    }
  }

  public static validarDescripcion(descripcion: string): string {
    const limpia = descripcion.trim();

    if (limpia.length < MIN_LONGITUD_DESCRIPCION_OBSERVACION) {
      throw new ReglaNegocioException(
        `La descripción de la observación o recomendación debe tener al menos ${MIN_LONGITUD_DESCRIPCION_OBSERVACION} caracteres.`,
        CodigoDeViolacion.DATOS_INSUFICIENTES,
      );
    }

    if (limpia.length > MAX_LONGITUD_DESCRIPCION_OBSERVACION) {
      throw new ReglaNegocioException(
        `La descripción de la observación o recomendación no puede exceder ${MAX_LONGITUD_DESCRIPCION_OBSERVACION} caracteres.`,
        CodigoDeViolacion.DATOS_INSUFICIENTES,
      );
    }

    return limpia;
  }

  /**
   * Instancia una nueva observación/recomendación en la entrega actual.
   * No permite nacer en estado SOLVENTADA.
   */
  public static crearNueva(
    params: CrearNuevaObservacionParams,
  ): ObservacionEntity {
    const descripcionLimpia = ObservacionEntity.validarDescripcion(
      params.descripcion,
    );

    if (
      params.estadoSolvencia !== EstadosSolvencia.NO_SOLVENTADA &&
      params.estadoSolvencia !== EstadosSolvencia.PARCIALMENTE_SOLVENTADA
    ) {
      throw new ReglaNegocioException(
        'Una nueva observación o recomendación no puede nacer en estado SOLVENTADA.',
        CodigoDeViolacion.DATOS_INSUFICIENTES,
      );
    }

    return new ObservacionEntity(
      params.id,
      params.entregaId,
      params.numeroSecuencia,
      descripcionLimpia,
      params.estadoSolvencia,
      params.versionActual,
      null,
    );
  }

  /**
   * Genera una nueva instancia inmutable para el snapshot de la entrega actual
   * preservando numeroSecuencia y versionOrigen, sin mutar la versión previa.
   */
  public evolucionarParaNuevaEntrega(
    params: EvolucionarObservacionParams,
  ): ObservacionEntity {
    const descripcionLimpia = ObservacionEntity.validarDescripcion(
      params.nuevaDescripcion,
    );

    if (!ESTADOS_SOLVENCIA_EVALUACION.has(params.nuevoEstadoSolvencia)) {
      throw new ReglaNegocioException(
        `El estado de solvencia '${String(params.nuevoEstadoSolvencia)}' no es válido para evaluar una observación.`,
        CodigoDeViolacion.DATOS_INSUFICIENTES,
      );
    }

    let nuevaVersionSolventada: number | null;

    if (params.nuevoEstadoSolvencia === EstadosSolvencia.SOLVENTADA) {
      nuevaVersionSolventada =
        this.estadoSolvencia === EstadosSolvencia.SOLVENTADA
          ? this.versionSolventada
          : params.versionActual;
    } else {
      // Abierta o reabierta por regresión: limpia versionSolventada solo en este snapshot
      nuevaVersionSolventada = null;
    }

    return new ObservacionEntity(
      params.observacionId,
      params.nuevaEntregaId,
      this.numeroSecuencia,
      descripcionLimpia,
      params.nuevoEstadoSolvencia,
      this.versionOrigen,
      nuevaVersionSolventada,
    );
  }

  public getId(): string {
    return this.id;
  }

  public getEntregaId(): string {
    return this.entregaId;
  }

  public getNumeroSecuencia(): number {
    return this.numeroSecuencia;
  }

  public getDescripcion(): string {
    return this.descripcion;
  }

  public getEstadoSolvencia(): EstadosSolvencia {
    return this.estadoSolvencia;
  }

  public getVersionOrigen(): number {
    return this.versionOrigen;
  }

  public getVersionSolventada(): number | null {
    return this.versionSolventada;
  }

  public estaAbierta(): boolean {
    return (
      this.estadoSolvencia === EstadosSolvencia.NO_SOLVENTADA ||
      this.estadoSolvencia === EstadosSolvencia.PARCIALMENTE_SOLVENTADA
    );
  }

  public estaSolventada(): boolean {
    return this.estadoSolvencia === EstadosSolvencia.SOLVENTADA;
  }
}
