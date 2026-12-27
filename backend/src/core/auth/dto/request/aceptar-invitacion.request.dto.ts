import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class AceptarInvitacionRequestDto {
  @ApiProperty({
    description: 'Token temporal de invitación recibido por correo',
    minLength: 32,
    maxLength: 256,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(256)
  token!: string;

  @ApiProperty({
    description:
      'Contraseña elegida por el usuario (10–128 caracteres, mayúscula, minúscula y dígito)',
    minLength: 10,
    maxLength: 128,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(256)
  password!: string;
}
