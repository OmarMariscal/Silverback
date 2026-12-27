import { EstadoUsuario } from '@domain/personal/estado-usuario.enum';
import { Roles } from '@domain/roles/roles.enum';
import { ApiProperty } from '@nestjs/swagger';
import { CentroResumenDto } from './centro-resumen.dto';

export class UsuarioSesionDto {
  @ApiProperty({
    format: 'uuid',
    example: 'a8f99f0d-c949-4feb-b849-44a5305e2f45',
  })
  id!: string;

  @ApiProperty({ example: 'Mtro. Braulio Vicente Rodríguez' })
  nombre_completo!: string;

  @ApiProperty({
    format: 'email',
    example: 'braulio.vicente@academicos.udg.mx',
  })
  correo!: string;

  @ApiProperty({
    enum: Roles,
    enumName: 'RolUsuario',
    example: Roles.CONTRALOR,
  })
  rol!: Roles;

  @ApiProperty({
    enum: EstadoUsuario,
    enumName: 'EstadoUsuario',
    example: EstadoUsuario.ACTIVO,
  })
  estado!: EstadoUsuario;

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    example: 'a8f99f0d-aaaa-4feb-b849-44a5305e2f45',
  })
  perfil_id!: string | null;

  @ApiProperty({
    type: () => CentroResumenDto,
    nullable: true,
  })
  centro!: CentroResumenDto | null;

  @ApiProperty({
    type: [String],
    example: ['LEER_POA', 'GESTIONAR_CONTENIDO_POA'],
  })
  permisos!: string[];
}
