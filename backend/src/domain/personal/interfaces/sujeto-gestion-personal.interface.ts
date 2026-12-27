import { Roles } from '@domain/roles/roles.enum';
import { EstadoUsuario } from '../estado-usuario.enum';

export interface SujetoGestionPersonal {
  usuarioId: string;
  rol: Roles;
  estado: EstadoUsuario;
  centroId: string | null;
  enJurisdiccionActor: boolean;
}
