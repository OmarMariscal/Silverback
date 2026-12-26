import { ApiProperty } from '@nestjs/swagger';

export class PersonalKpisDto {
  @ApiProperty({ minimum: 0, example: 3 })
  total_centros!: number;

  @ApiProperty({ minimum: 0, example: 2 })
  centros_con_titular!: number;

  @ApiProperty({ minimum: 0, example: 1 })
  centros_vacantes!: number;

  @ApiProperty({ minimum: 0, example: 2 })
  invitaciones_pendientes!: number;

  @ApiProperty({ minimum: 0, example: 1 })
  usuarios_sin_centro!: number;

  @ApiProperty({ minimum: 0, example: 1 })
  usuarios_inhabilitados!: number;

  @ApiProperty({ example: true })
  permite_intercambio!: boolean;
}
