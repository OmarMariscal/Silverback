import { ApiProperty } from '@nestjs/swagger';

export class CentroResumenDto {
  @ApiProperty({
    format: 'uuid',
    example: '11111111-aaaa-4111-8111-111111111111',
  })
  id!: string;

  @ApiProperty({ example: 'CUCEI' })
  clave!: string;

  @ApiProperty({
    example: 'Centro Universitario de Ciencias Exactas e Ingenierías',
  })
  nombre!: string;
}
