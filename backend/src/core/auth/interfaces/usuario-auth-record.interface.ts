import { EstadoUsuario } from '@domain/personal/estado-usuario.enum';
import { Roles } from '@domain/roles/roles.enum';
import { CentroAuthResumen } from './centro-auth-resumen.interface';

export interface UsuarioAuthRecord {
  id: string;
  nombreCompleto: string;
  correo: string;
  passwordEncriptada: string;
  rol: Roles;
  estado: EstadoUsuario;
  tokenVersion: number;
  intentosFallidos: number;
  bloqueadoHasta: Date | null;
  fechaBaja: Date | null;
  motivoBaja: string | null;
  perfilId: string | null;
  centro: CentroAuthResumen | null;
}
