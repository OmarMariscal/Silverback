import type { SesionUsuario } from '@core/interfaces/sesion-usuario.interface';
import { DictaminarAutorizacionRequestDto } from '@modules/actividades/dto/request/dictaminar-autorizacion.request.dto';

export interface SubActividadDictaminarAutorizacionCommand {
  usuarioActual: SesionUsuario;
  subActividadId: string;
  dto: DictaminarAutorizacionRequestDto;
}
