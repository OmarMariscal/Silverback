import { ApiProperty } from '@nestjs/swagger';
import { IntegrantePlantelDto } from './integrante-plantel.dto';

export class CentroPersonalDto {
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

  @ApiProperty({
    type: () => IntegrantePlantelDto,
    nullable: true,
  })
  contralor_actual!: IntegrantePlantelDto | null;

  @ApiProperty({ type: () => [IntegrantePlantelDto] })
  auditores!: IntegrantePlantelDto[];
}
