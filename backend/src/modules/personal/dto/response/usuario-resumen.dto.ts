import { ApiProperty } from '@nestjs/swagger';

export class UsuarioResumenDto {
  @ApiProperty({
    format: 'uuid',
    example: 'a8f99f0d-c949-4feb-b849-44a5305e2f45',
  })
  id!: string;

  @ApiProperty({ example: 'Mtro. Braulio Vicente Rodríguez' })
  nombre_completo!: string;
}
