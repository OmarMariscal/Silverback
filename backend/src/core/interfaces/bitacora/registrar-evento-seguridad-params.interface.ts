import { TipoEventoSeguridad } from './tipo-evento-seguridad.enum';

export interface RegistrarEventoSeguridadParams {
  evento: TipoEventoSeguridad;
  actorUsuarioId?: string | null;
  objetivoUsuarioId?: string | null;
  centroId?: string | null;
  ipOrigen?: string | null;
  userAgent?: string | null;
  detalles?: Record<string, unknown> | null;
}
