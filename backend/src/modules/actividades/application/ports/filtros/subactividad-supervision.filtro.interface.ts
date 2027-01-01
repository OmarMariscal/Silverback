import { ContextoSeguridadUsuario } from '@core/interfaces/contexto-seguridad-usuario.interface';

export interface FiltrosSupervision {
  usuarioUuid: string;
  ctx?: ContextoSeguridadUsuario;
}
