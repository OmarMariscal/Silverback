import { Actor } from '@domain/roles/actor.interface';
import { Roles } from '@domain/roles/roles.enum';

export interface SesionUsuario {
  usuario_id: string;
  correo: string;
  nombre_completo: string;
  rol: Roles;
  centro_id: string | null;
  centro_clave: string | null;
  centro_nombre: string | null;
  perfil_id: string | null;
  token_version: number;
  sesion_id: string | null;
  actor: Actor;
}
