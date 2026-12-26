import { Roles } from '@domain/roles/roles.enum';

export interface ContextoSeguridadUsuario {
  usuarioId: string;
  rol: Roles;
  centroId: string | null;
  perfilId: string | null;
}
