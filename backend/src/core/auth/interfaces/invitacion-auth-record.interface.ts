import { InvitacionEntity } from '@domain/personal/invitacion.entity';
import { CentroAuthResumen } from './centro-auth-resumen.interface';

export interface InvitacionAuthRecord {
  entity: InvitacionEntity;
  centro: CentroAuthResumen | null;
  centroActivo: boolean | null;
  contralorActivoUsuarioId: string | null;
  contralorActivoNombre: string | null;
}
