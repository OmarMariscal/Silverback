import { ApiProperty } from '@nestjs/swagger';
import { HistorialAdscripcionItemDto } from './historial-adscripcion-item.dto';
import { UsuarioResumenDto } from './usuario-resumen.dto';

export class HistorialCentrosResponseDto {
  @ApiProperty({ type: () => UsuarioResumenDto })
  usuario!: UsuarioResumenDto;

  @ApiProperty({ type: () => [HistorialAdscripcionItemDto] })
  historial!: HistorialAdscripcionItemDto[];
}
