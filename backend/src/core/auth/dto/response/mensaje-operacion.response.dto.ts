import { ApiProperty } from '@nestjs/swagger';

export class MensajeOperacionResponseDto {
  @ApiProperty({ example: 'Sesión cerrada correctamente.' })
  mensaje!: string;
}
