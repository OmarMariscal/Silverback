import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class ValidarTokenRequestDto {
  @ApiProperty({
    description: 'Token temporal recibido en el correo (en cuerpo JSON)',
    minLength: 32,
    maxLength: 256,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(256)
  token!: string;
}
