import { CentroAuthResumen } from '@core/auth/interfaces/centro-auth-resumen.interface';
import { Roles } from '@domain/roles/roles.enum';

export interface HistorialAdscripcionRecord {
  id: string;
  centro: CentroAuthResumen;
  rol: Roles;
  fechaInicio: Date;
  fechaFin: Date | null;
  motivo: string | null;
  asignadoPor: { id: string; nombreCompleto: string } | null;
}
