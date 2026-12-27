import { EntregaSubActividadEntity } from '../entrega-subactividad.entity';
import { EstadosSolvencia } from '../estados-solvencia.enum';
import { ObservacionEntity } from '../observacion.entity';

export interface EvaluacionObservacionArrastradaParams {
  numeroSecuencia: number;
  descripcion: string;
  estadoSolvencia: EstadosSolvencia;
}

export interface NuevaObservacionDictamenParams {
  descripcion: string;
  estadoSolvencia: EstadosSolvencia;
}

export interface DictaminarDevolucionParams {
  entregaIdSolicitada: string;
  entregaActual: EntregaSubActividadEntity | null;
  observacionesPrevias: ObservacionEntity[];
  observacionesArrastradas: EvaluacionObservacionArrastradaParams[];
  nuevasObservaciones?: NuevaObservacionDictamenParams[];
  comentarioDictamen?: string | null;
  fechaDictamen?: Date;
  generadorId?: () => string;
}

export interface DictaminarAprobacionParams extends DictaminarDevolucionParams {
  forzarAutorizacionConPendientes?: boolean;
}

export interface DetallesSalvedades extends Record<string, unknown> {
  pendientes_totales: number;
  no_solventadas: number;
  parcialmente_solventadas: number;
}
