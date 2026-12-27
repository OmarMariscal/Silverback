import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty } from 'class-validator';

export class RecuperarPasswordRequestDto {
  @ApiProperty({
    example: 'braulio.vicente@academicos.udg.mx',
    description: 'Correo electrónico de la cuenta a recuperar',
    format: 'email',
  })
  @IsNotEmpty()
  @IsEmail()
  correo!: string;
}
