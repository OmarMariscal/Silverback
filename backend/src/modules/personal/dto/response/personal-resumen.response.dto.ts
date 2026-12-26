import { ApiProperty } from '@nestjs/swagger';
import { CentroPersonalDto } from './centro-personal.dto';
import { PersonalKpisDto } from './personal-kpis.dto';
import { UsuarioInhabilitadoDto } from './usuario-inhabilitado.dto';
import { UsuarioSinCentroDto } from './usuario-sin-centro.dto';

export class PersonalResumenResponseDto {
  @ApiProperty({ type: () => PersonalKpisDto })
  kpis!: PersonalKpisDto;

  @ApiProperty({ type: () => [CentroPersonalDto] })
  centros!: CentroPersonalDto[];

  @ApiProperty({ type: () => [UsuarioSinCentroDto] })
  usuarios_sin_centro!: UsuarioSinCentroDto[];

  @ApiProperty({ type: () => [UsuarioInhabilitadoDto] })
  usuarios_inhabilitados!: UsuarioInhabilitadoDto[];
}
