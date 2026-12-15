import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { HttpErrorDto } from '@core/common/dto/response/http-error.dto';
import { RequirePermissions } from '@core/decorators/roles.decorador';
import { UsuarioActual } from '@core/decorators/usuario-actual.decorador';
import { JwtAuthGuard } from '@core/guards/jwt.guard';
import { PermisosGuard } from '@core/guards/roles.guard';
import type { SesionUsuario } from '@core/interfaces/sesion-usuario.interface';
import { Permisos } from '@domain/roles/permisos.enum';
import { SubactividadesSupervisionService } from '../../application/subactividades-supervision.service';
import { DictaminarAutorizacionRequestDto } from '../../dto/request/dictaminar-autorizacion.request.dto';
import { DictaminarDevolucionRequestDto } from '../../dto/request/dictaminar-devolucion.request.dto';
import { DictamenAutorizacionResponseDto } from '../../dto/response/dictamen-autorizacion.response.dto';
import { DictamenDevolucionResponseDto } from '../../dto/response/dictamen-devolucion.response.dto';
import { VistaSupervisionResponseDto } from '../../dto/response/vista-supervision.response.dto';

@ApiTags('Subactividades (Supervisión y Dictamen)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermisosGuard)
@Controller('sub-actividades')
export class SubactividadesSupervisionController {
  constructor(
    private readonly supervisionService: SubactividadesSupervisionService,
  ) {}

  @ApiOperation({
    summary:
      'Obtener vista completa de supervisión de una subactividad (Rol JEFA)',
    description:
      'Devuelve la cabecera operativa con tipo (AUDITORIA/REVISION) y permite_dictamen (sin bloqueo por cambio de año fiscal), información del plantel, entrega actual con evidencias, observaciones acumuladas para evaluar e historial de versiones.',
  })
  @ApiParam({
    name: 'subActividadId',
    description: 'Identificador único (UUID v4) de la subactividad.',
    example: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
    format: 'uuid',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Vista de supervisión generada con éxito.',
    type: VistaSupervisionResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Token JWT ausente, inválido o expirado.',
    type: HttpErrorDto,
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description:
      'Rol sin permisos o recurso fuera de la jurisdicción de la Jefa (IDOR Multi-Jefa).',
    type: HttpErrorDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Subactividad no encontrada.',
    type: HttpErrorDto,
  })
  @RequirePermissions(Permisos.GESTIONAR_SUPERVISION_SUBACTIVIDADES)
  @Get(':subActividadId/vista-supervision')
  async getVistaSupervision(
    @UsuarioActual() usuarioActual: SesionUsuario,
    @Param('subActividadId', ParseUUIDPipe) subActividadId: string,
  ): Promise<VistaSupervisionResponseDto> {
    return await this.supervisionService.getVistaSupervision({
      usuarioActual,
      subActividadId,
    });
  }

  @ApiOperation({
    summary:
      'Emitir dictamen de devolución con observaciones/recomendaciones (Rol JEFA)',
    description:
      'Evalúa la entrega activa en EN_REVISION, persiste el snapshot inmutable de todas las observaciones/recomendaciones (arrastradas + nuevas), cambia la entrega a DEVUELTA_CON_OBSERVACIONES y la subactividad a DEVUELTA.',
  })
  @ApiParam({
    name: 'subActividadId',
    description: 'Identificador único (UUID v4) de la subactividad.',
    example: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
    format: 'uuid',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description:
      'Subactividad devuelta con snapshot inmutable de observaciones/recomendaciones.',
    type: DictamenDevolucionResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Violación de regla de negocio o validación de payload.',
    type: HttpErrorDto,
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Token JWT ausente, inválido o expirado.',
    type: HttpErrorDto,
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description:
      'Rol sin permisos o recurso fuera de la jurisdicción de la Jefa (IDOR Multi-Jefa).',
    type: HttpErrorDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Subactividad no encontrada.',
    type: HttpErrorDto,
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description:
      'La entrega ya fue dictaminada o no coincide con la versión activa en revisión.',
    type: HttpErrorDto,
  })
  @RequirePermissions(Permisos.GESTIONAR_SUPERVISION_SUBACTIVIDADES)
  @HttpCode(HttpStatus.OK)
  @Post(':subActividadId/dictamen/devolver')
  async devolverSubActividad(
    @UsuarioActual() usuarioActual: SesionUsuario,
    @Param('subActividadId', ParseUUIDPipe) subActividadId: string,
    @Body() dto: DictaminarDevolucionRequestDto,
  ): Promise<DictamenDevolucionResponseDto> {
    return await this.supervisionService.devolverSubActividad({
      usuarioActual,
      subActividadId,
      dto,
    });
  }

  @ApiOperation({
    summary:
      'Autorizar y concluir una subactividad (limpia o con salvedades — Rol JEFA)',
    description:
      'Persiste el snapshot final de observaciones/recomendaciones, marca la entrega activa como APROBADA, cambia la subactividad a CONCLUIDA y recalcula atómicamente Actividad.porcentaje_global.',
  })
  @ApiParam({
    name: 'subActividadId',
    description: 'Identificador único (UUID v4) de la subactividad.',
    example: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
    format: 'uuid',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description:
      'Subactividad concluida exitosamente y avance de la Actividad recalculado.',
    type: DictamenAutorizacionResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description:
      'Error de validación (ej. justificación < 15 caracteres al forzar salvedades).',
    type: HttpErrorDto,
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Token JWT ausente, inválido o expirado.',
    type: HttpErrorDto,
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description:
      'Rol sin permisos o recurso fuera de la jurisdicción de la Jefa (IDOR Multi-Jefa).',
    type: HttpErrorDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Subactividad no encontrada.',
    type: HttpErrorDto,
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description:
      'Conflicto: confirmación explícita de salvedades requerida o conflicto de concurrencia.',
    type: HttpErrorDto,
  })
  @RequirePermissions(Permisos.GESTIONAR_SUPERVISION_SUBACTIVIDADES)
  @HttpCode(HttpStatus.OK)
  @Post(':subActividadId/dictamen/autorizar')
  async autorizarSubActividad(
    @UsuarioActual() usuarioActual: SesionUsuario,
    @Param('subActividadId', ParseUUIDPipe) subActividadId: string,
    @Body() dto: DictaminarAutorizacionRequestDto,
  ): Promise<DictamenAutorizacionResponseDto> {
    return await this.supervisionService.autorizarSubActividad({
      usuarioActual,
      subActividadId,
      dto,
    });
  }
}
