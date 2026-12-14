import { EntregaSubActividadEntity } from '@domain/actividad/entrega-subactividad.entity';
import { ObservacionEntity } from '@domain/actividad/observacion.entity';
import { SubactividadEntity } from '@domain/actividad/subactividad.entity';
import { TransactionHandle } from '@domain/shared/transaction.interface';
import { ContextoDictamenSubactividadResult } from './results/subactividad-contexto-dictamen.result';
import { DictamenGuardadoResult } from './results/subactividad-dictamen-guardado.result';

export const SUBACTIVIDAD_SUPERVISION_REPOSITORY_TOKEN = Symbol(
  'SUBACTIVIDAD_SUPERVISION_REPOSITORY_TOKEN',
);

export interface GuardarDictamenSupervisionParams {
  actividadId: string;
  subActividad: SubactividadEntity;
  entrega: EntregaSubActividadEntity;
  observacionesSnapshot: ObservacionEntity[];
  recalcularPorcentajeActividad: boolean;
}

export interface ISubactividadSupervisionRepository {
  obtenerPorIdConContexto(
    subActividadId: string,
    tx?: TransactionHandle,
  ): Promise<SubactividadEntity | null>;

  obtenerContextoDictamen(
    subActividadId: string,
    tx?: TransactionHandle,
  ): Promise<ContextoDictamenSubactividadResult | null>;

  guardarDictamen(
    params: GuardarDictamenSupervisionParams,
    tx?: TransactionHandle,
  ): Promise<DictamenGuardadoResult>;
}
