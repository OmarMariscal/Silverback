import { CentroResumenDto } from '@core/auth/dto/response/centro-resumen.dto';
import { EstadoUsuario } from '@domain/personal/estado-usuario.enum';
import { ApiProperty } from '@nestjs/swagger';

export class EstadoUsuarioResponseDto {
  @ApiProperty({
    format: 'uuid',
    example: '44444444-4444-4444-8444-444444444444',
  })
  usuario_id!: string;

  @ApiProperty({
    enum: EstadoUsuario,
    enumName: 'EstadoUsuario',
    example: EstadoUsuario.INACTIVO,
  })
  estado!: EstadoUsuario;

  @ApiProperty({
    type: () => CentroResumenDto,
    nullable: true,
  })
  centro!: CentroResumenDto | null;

  @ApiProperty({ example: 'La cuenta ha sido inhabilitada correctamente.' })
  mensaje!: string;
}
