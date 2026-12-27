import { ApiProperty } from '@nestjs/swagger';
import { CambioCentroResponseDto } from './cambio-centro.response.dto';

export class IntercambiarContraloresResponseDto {
  @ApiProperty({ type: () => CambioCentroResponseDto })
  contralor_a!: CambioCentroResponseDto;

  @ApiProperty({ type: () => CambioCentroResponseDto })
  contralor_b!: CambioCentroResponseDto;

  @ApiProperty({
    example: 'Intercambio bienal ejecutado correctamente entre ambos centros.',
  })
  mensaje!: string;
}
