import { Roles } from '@domain/roles/roles.enum';

export interface UsuarioSinCentroRecord {
  usuarioId: string;
  nombreCompleto: string;
  correo: string;
  rol: Roles;
  ultimoCentroClave: string | null;
  fechaSalida: Date | null;
}
