import type { SesionUsuario } from '@core/interfaces/sesion-usuario.interface';

export interface SubActividadVistaSupervisionQuery {
  usuarioActual: SesionUsuario;
  subActividadId: string;
}
