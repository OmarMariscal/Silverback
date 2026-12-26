import { IntegrantePlantelRecord } from './integrante-plantel-record.interface';

export interface CentroPersonalRecord {
  id: string;
  clave: string;
  nombre: string;
  contralorActual: IntegrantePlantelRecord | null;
  auditores: IntegrantePlantelRecord[];
}
