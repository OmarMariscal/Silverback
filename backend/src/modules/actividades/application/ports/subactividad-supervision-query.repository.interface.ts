import { VistaSupervisionRaw } from './results/subactividad-vista-supervision.result';

export const SUBACTIVIDADES_SUPERVISION_QUERY_REPOSITORY_TOKEN = Symbol(
  'SUBACTIVIDADES_SUPERVISION_QUERY_REPOSITORY_TOKEN',
);

export interface ISubactividadSupervisionQueryRepository {
  obtenerVistaSupervision(
    subActividadId: string,
  ): Promise<VistaSupervisionRaw | null>;
}
