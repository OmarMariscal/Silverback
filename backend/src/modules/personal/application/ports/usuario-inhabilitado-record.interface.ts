import { Roles } from '@domain/roles/roles.enum';

export interface UsuarioInhabilitadoRecord {
  usuarioId: string;
  nombreCompleto: string;
  correo: string;
  rol: Roles;
  fechaBaja: Date | null;
  motivoBaja: string | null;
}
