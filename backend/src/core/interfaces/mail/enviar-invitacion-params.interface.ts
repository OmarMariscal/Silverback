import { Roles } from '@domain/roles/roles.enum';

export interface EnviarInvitacionParams {
  destinatario: string;
  nombreCompleto: string;
  rol: Roles;
  centroNombre: string | null;
  centroClave: string | null;
  enlaceActivacion: string;
  expiraEnHoras: number;
  emitidoPorNombre: string;
}
