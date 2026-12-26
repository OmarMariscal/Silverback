import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class RestablecerPasswordRequestDto {
  @ApiProperty({
    description: 'Token temporal de recuperación de un solo uso',
    minLength: 32,
    maxLength: 256,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(256)
  token!: string;

  @ApiProperty({
    description:
      'Nueva contraseña (10–128 caracteres, mayúscula, minúscula y dígito)',
    minLength: 10,
    maxLength: 128,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(256)
  nueva_password!: string;
}
