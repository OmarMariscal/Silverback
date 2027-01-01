import { ContextoSeguridadUsuario } from '@core/interfaces/contexto-seguridad-usuario.interface';

export interface FiltroActividadResumen {
  usuarioUuid: string;
  actividadId: string;
  ctx?: ContextoSeguridadUsuario;
}
