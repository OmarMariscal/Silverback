import { Roles } from '@domain/roles/roles.enum';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CrearInvitacionRequestDto {
  @ApiProperty({
    minLength: 3,
    maxLength: 150,
    example: 'Mtra. Laura Méndez Ruiz',
  })
  @IsString()
  @MinLength(3)
  @MaxLength(150)
  nombre_completo!: string;

  @ApiProperty({
    format: 'email',
    example: 'laura.mendez@academicos.udg.mx',
  })
  @IsEmail()
  correo!: string;

  @ApiProperty({
    enum: [Roles.JEFA, Roles.CONTRALOR, Roles.AUDITOR],
    enumName: 'RolInvitable',
    example: Roles.CONTRALOR,
  })
  @IsEnum([Roles.JEFA, Roles.CONTRALOR, Roles.AUDITOR])
  rol!: Roles;

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    example: '33333333-3333-4333-8333-333333333333',
  })
  @IsOptional()
  @IsUUID()
  centro_id?: string | null;
}
