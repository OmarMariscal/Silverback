import { ContextoSeguridadUsuario } from '@core/interfaces/contexto-seguridad-usuario.interface';

export interface FiltroProximasAVencer {
  limite: number;
  usuarioUuid: string;
  ctx?: ContextoSeguridadUsuario;
}
