import type { SesionUsuario } from '@core/interfaces/sesion-usuario.interface';
import { DictaminarDevolucionRequestDto } from '@modules/actividades/dto/request/dictaminar-devolucion.request.dto';

export interface SubActividadDictaminarDevolucionCommand {
  usuarioActual: SesionUsuario;
  subActividadId: string;
  dto: DictaminarDevolucionRequestDto;
}
