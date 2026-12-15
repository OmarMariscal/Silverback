import { DictaminadorResumenRaw } from './subactividad-vista-supervision.result';

export interface DictamenGuardadoResult {
  dictaminadoPor: DictaminadorResumenRaw;
  porcentajeGlobalActividad?: number;
}
