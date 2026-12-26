import { EntregaSubActividadEntity } from '../entrega-subactividad.entity';
import { EstadosActividades } from '../estados-actividades.enum';
import { ObservacionEntity } from '../observacion.entity';

export interface ResumenObservacionesDominio {
  total: number;
  solventadas: number;
  parcialmenteSolventadas: number;
  noSolventadas: number;
}

export interface DictaminarEntregaResult {
  entrega: EntregaSubActividadEntity;
  observacionesSnapshot: ObservacionEntity[];
  estadoAnterior: EstadosActividades;
  estadoNuevo: EstadosActividades;
  autorizadaConPendientes: boolean;
  resumenObservaciones: ResumenObservacionesDominio;
}
