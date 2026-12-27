import { Roles } from '@domain/roles/roles.enum';

export interface CrearUsuarioConPerfilParams {
  nombreCompleto: string;
  correo: string;
  passwordEncriptada: string;
  rol: Roles;
  centroId: string | null;
  ahora: Date;
  asignadoPorUsuarioId: string;
}
