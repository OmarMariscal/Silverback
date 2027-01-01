import { ContextoSeguridadUsuario } from '@core/interfaces/contexto-seguridad-usuario.interface';

export interface FiltroSeleccionadas {
  usuarioUuid: string;
  actividadId: string;
  ctx?: ContextoSeguridadUsuario;
}
