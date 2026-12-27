import { EstadoInvitacion } from '@domain/personal/estado-invitacion.enum';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';

export class ListarInvitacionesQueryDto {
  @ApiPropertyOptional({
    enum: EstadoInvitacion,
    enumName: 'EstadoInvitacion',
    default: EstadoInvitacion.PENDIENTE,
  })
  @IsOptional()
  @IsEnum(EstadoInvitacion)
  estado?: EstadoInvitacion;
}
