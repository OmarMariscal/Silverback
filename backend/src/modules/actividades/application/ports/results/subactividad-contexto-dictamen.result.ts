import { EntregaSubActividadEntity } from '@domain/actividad/entrega-subactividad.entity';
import { ObservacionEntity } from '@domain/actividad/observacion.entity';
import { SubactividadEntity } from '@domain/actividad/subactividad.entity';

export interface ContextoDictamenSubactividadResult {
  actividadId: string;
  subActividad: SubactividadEntity;
  entregaActual: EntregaSubActividadEntity | null;
  observacionesPrevias: ObservacionEntity[];
}
