import { ContextoSeguridadUsuario } from '@core/interfaces/contexto-seguridad-usuario.interface';

export interface FiltroObtenerPorActividadId {
  usuarioUuid: string;
  actividadId: string;
  ctx?: ContextoSeguridadUsuario;
}
