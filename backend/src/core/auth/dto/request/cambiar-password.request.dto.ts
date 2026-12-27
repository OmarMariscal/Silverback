import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CambiarPasswordRequestDto {
  @ApiProperty({
    description: 'Contraseña actual de la cuenta autenticada',
    minLength: 1,
  })
  @IsString()
  @IsNotEmpty()
  password_actual!: string;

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
