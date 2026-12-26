import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength } from 'class-validator';

export class InhabilitarUsuarioRequestDto {
  @ApiProperty({
    minLength: 10,
    maxLength: 1000,
    example: 'Cambio de adscripción fuera de la red de contralorías.',
  })
  @IsString()
  @MaxLength(1000)
  motivo_baja!: string;
}
