import { Actor } from '@domain/roles/actor.interface';
import { Roles } from '@domain/roles/roles.enum';

export interface CrearInvitacionParams {
  id: string;
  actor: Actor;
  invitadoPorUsuarioId: string;
  nombreCompleto: string;
  correo: string;
  rol: Roles;
  centroId: string | null;
  tokenHash: string;
  expiraEn: Date;
  centroEnJurisdiccionActor?: boolean;
  dominiosPermitidos?: string | readonly string[] | null;
  fechaCreacion?: Date;
}
