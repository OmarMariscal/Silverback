import { EstadoInvitacion } from '@domain/personal/estado-invitacion.enum';
import { Roles } from '@domain/roles/roles.enum';

export interface CrearInvitacionPersistenciaParams {
  id: string;
  correo: string;
  nombreCompleto: string;
  rol: Roles;
  centroId: string | null;
  estado: EstadoInvitacion;
  tokenHash: string;
  expiraEn: Date;
  invitadoPorUsuarioId: string;
  fechaCreacion: Date;
}
