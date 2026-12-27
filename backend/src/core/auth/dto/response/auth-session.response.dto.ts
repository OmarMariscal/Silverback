import { ApiProperty } from '@nestjs/swagger';
import { UsuarioSesionDto } from './usuario-sesion.dto';

export class AuthSessionResponseDto {
  @ApiProperty({ type: () => UsuarioSesionDto })
  usuario!: UsuarioSesionDto;
}
