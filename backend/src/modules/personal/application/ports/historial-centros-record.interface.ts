import { HistorialAdscripcionRecord } from './historial-adscripcion-record.interface';

export interface HistorialCentrosRecord {
  usuario: { id: string; nombreCompleto: string };
  historial: HistorialAdscripcionRecord[];
}
