import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
} from 'class-validator';

export class AuthLoginRequestDto {
  @ApiProperty({
    example: 'braulio.vicente@academicos.udg.mx',
    description: 'Correo electrónico institucional registrado',
    format: 'email',
  })
  @IsNotEmpty()
  @IsEmail()
  correo!: string;

  @ApiProperty({
    example: 'Contralor2026!',
    description: 'Contraseña de acceso',
    minLength: 1,
  })
  @IsNotEmpty()
  @IsString()
  password!: string;

  @ApiPropertyOptional({
    example: false,
    description: 'Extiende la duración del Refresh Token (30 días por defecto)',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  recordar_dispositivo?: boolean = false;
}
