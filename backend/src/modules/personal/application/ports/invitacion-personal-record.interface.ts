import { CentroAuthResumen } from '@core/auth/interfaces/centro-auth-resumen.interface';
import { InvitacionEntity } from '@domain/personal/invitacion.entity';

export interface InvitacionPersonalRecord {
  entity: InvitacionEntity;
  centro: CentroAuthResumen | null;
  centroJefaUsuarioId: string | null;
}
