import { CentroAuthResumen } from '@core/auth/interfaces/centro-auth-resumen.interface';
import { EstadoUsuario } from '@domain/personal/estado-usuario.enum';
import { Roles } from '@domain/roles/roles.enum';

export interface UsuarioGestionRecord {
  id: string;
  nombreCompleto: string;
  correo: string;
  rol: Roles;
  estado: EstadoUsuario;
  fechaBaja: Date | null;
  motivoBaja: string | null;
  perfilId: string | null;
  centro: CentroAuthResumen | null;
  centroActivo: boolean | null;
  centroJefaUsuarioId: string | null;
  invitacionOrigenInvitadoPorUsuarioId: string | null;
}
