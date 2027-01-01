import { ContextoSeguridadUsuario } from '@core/interfaces/contexto-seguridad-usuario.interface';

export interface FiltroActividadFichaTecnica {
  usuarioUuid: string;
  actividadId: string;
  ctx?: ContextoSeguridadUsuario;
}
