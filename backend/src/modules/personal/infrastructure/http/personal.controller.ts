import { MensajeOperacionResponseDto } from '@core/auth/dto/response/mensaje-operacion.response.dto';
import { extraerMetadatosRequest } from '@core/auth/utils/auth-cookies.util';
import { HttpErrorDto } from '@core/common/dto/response/http-error.dto';
import { RequirePermissions } from '@core/decorators/roles.decorador';
import { UsuarioActual } from '@core/decorators/usuario-actual.decorador';
import { JwtAuthGuard } from '@core/guards/jwt.guard';
import { PermisosGuard } from '@core/guards/roles.guard';
import type { SesionUsuario } from '@core/interfaces/sesion-usuario.interface';
import { Permisos } from '@domain/roles/permisos.enum';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { PersonalService } from '../../application/personal.service';
import { CambiarCentroUsuarioRequestDto } from '../../dto/request/cambiar-centro-usuario.request.dto';
import { CrearInvitacionRequestDto } from '../../dto/request/crear-invitacion.request.dto';
import { InhabilitarUsuarioRequestDto } from '../../dto/request/inhabilitar-usuario.request.dto';
import { IntercambiarContraloresRequestDto } from '../../dto/request/intercambiar-contralores.request.dto';
import { ListarInvitacionesQueryDto } from '../../dto/request/listar-invitaciones.query.dto';
import { ReactivarUsuarioRequestDto } from '../../dto/request/reactivar-usuario.request.dto';
import { CambioCentroResponseDto } from '../../dto/response/cambio-centro.response.dto';
import { EstadoUsuarioResponseDto } from '../../dto/response/estado-usuario.response.dto';
import { HistorialCentrosResponseDto } from '../../dto/response/historial-centros.response.dto';
import { IntercambiarContraloresResponseDto } from '../../dto/response/intercambiar-contralores.response.dto';
import { InvitacionItemDto } from '../../dto/response/invitacion-item.dto';
import { InvitacionesListResponseDto } from '../../dto/response/invitaciones-list.response.dto';
import { PersonalResumenResponseDto } from '../../dto/response/personal-resumen.response.dto';

@ApiTags('Gestión de Personal')
@ApiCookieAuth('cookieAuth')
@ApiBearerAuth('bearerAuth')
@Controller('personal')
@UseGuards(JwtAuthGuard, PermisosGuard)
@RequirePermissions(Permisos.GESTIONAR_PERSONAL_JURISDICCION)
export class PersonalController {
  constructor(private readonly personalService: PersonalService) {}

  @Get('resumen')
  @ApiOperation({
    operationId: 'personalGetResumen',
    summary:
      'Obtener panel integral de centros, titulares, auditores, usuarios sin centro e inhabilitados',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Resumen operativo de personal y planteles.',
    type: PersonalResumenResponseDto,
  })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, type: HttpErrorDto })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, type: HttpErrorDto })
  obtenerResumen(
    @UsuarioActual() sesion: SesionUsuario,
  ): Promise<PersonalResumenResponseDto> {
    return this.personalService.obtenerResumen(sesion);
  }

  @Get('invitaciones')
  @ApiOperation({
    operationId: 'personalListarInvitaciones',
    summary: 'Listar invitaciones de la jurisdicción actual',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Listado de invitaciones recuperado con éxito.',
    type: InvitacionesListResponseDto,
  })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, type: HttpErrorDto })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, type: HttpErrorDto })
  listarInvitaciones(
    @UsuarioActual() sesion: SesionUsuario,
    @Query() query: ListarInvitacionesQueryDto,
  ): Promise<InvitacionesListResponseDto> {
    return this.personalService.listarInvitaciones(sesion, query.estado);
  }

  @Post('invitaciones')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    operationId: 'personalCrearInvitacion',
    summary: 'Emitir nueva invitación privada de registro',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Invitación creada y correo enviado.',
    type: InvitacionItemDto,
  })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, type: HttpErrorDto })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, type: HttpErrorDto })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, type: HttpErrorDto })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, type: HttpErrorDto })
  @ApiResponse({ status: HttpStatus.CONFLICT, type: HttpErrorDto })
  crearInvitacion(
    @UsuarioActual() sesion: SesionUsuario,
    @Body() dto: CrearInvitacionRequestDto,
    @Req() req: Request,
  ): Promise<InvitacionItemDto> {
    return this.personalService.crearInvitacion(
      sesion,
      dto,
      extraerMetadatosRequest(req),
    );
  }

  @Post('invitaciones/:invitacionId/reenviar')
  @HttpCode(HttpStatus.OK)
  @ApiParam({ name: 'invitacionId', format: 'uuid' })
  @ApiOperation({
    operationId: 'personalReenviarInvitacion',
    summary:
      'Reenviar invitación pendiente rotando su token y reiniciando vigencia (72h)',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Token rotado y correo reenviado.',
    type: InvitacionItemDto,
  })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, type: HttpErrorDto })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, type: HttpErrorDto })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, type: HttpErrorDto })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, type: HttpErrorDto })
  reenviarInvitacion(
    @UsuarioActual() sesion: SesionUsuario,
    @Param('invitacionId', ParseUUIDPipe) invitacionId: string,
    @Req() req: Request,
  ): Promise<InvitacionItemDto> {
    return this.personalService.reenviarInvitacion(
      sesion,
      invitacionId,
      extraerMetadatosRequest(req),
    );
  }

  @Post('invitaciones/:invitacionId/revocar')
  @HttpCode(HttpStatus.OK)
  @ApiParam({ name: 'invitacionId', format: 'uuid' })
  @ApiOperation({
    operationId: 'personalRevocarInvitacion',
    summary: 'Revocar invitación pendiente',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Invitación revocada de forma definitiva.',
    type: MensajeOperacionResponseDto,
  })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, type: HttpErrorDto })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, type: HttpErrorDto })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, type: HttpErrorDto })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, type: HttpErrorDto })
  revocarInvitacion(
    @UsuarioActual() sesion: SesionUsuario,
    @Param('invitacionId', ParseUUIDPipe) invitacionId: string,
    @Req() req: Request,
  ): Promise<MensajeOperacionResponseDto> {
    return this.personalService.revocarInvitacion(
      sesion,
      invitacionId,
      extraerMetadatosRequest(req),
    );
  }

  @Patch('usuarios/:usuarioId/centro')
  @ApiParam({ name: 'usuarioId', format: 'uuid' })
  @ApiOperation({
    operationId: 'personalCambiarCentroUsuario',
    summary:
      'Asignar, trasladar o desasignar el Centro Universitario de un Contralor o Auditor',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Adscripción actualizada con efecto inmediato.',
    type: CambioCentroResponseDto,
  })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, type: HttpErrorDto })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, type: HttpErrorDto })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, type: HttpErrorDto })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, type: HttpErrorDto })
  @ApiResponse({ status: HttpStatus.CONFLICT, type: HttpErrorDto })
  cambiarCentroUsuario(
    @UsuarioActual() sesion: SesionUsuario,
    @Param('usuarioId', ParseUUIDPipe) usuarioId: string,
    @Body() dto: CambiarCentroUsuarioRequestDto,
    @Req() req: Request,
  ): Promise<CambioCentroResponseDto> {
    return this.personalService.cambiarCentroUsuario(
      sesion,
      usuarioId,
      dto,
      extraerMetadatosRequest(req),
    );
  }

  @Post('contralores/intercambiar')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: 'personalIntercambiarContralores',
    summary:
      'Intercambio bienal atómico entre dos Contralores Titulares activos (A ↔ B)',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Intercambio A ↔ B ejecutado atómicamente.',
    type: IntercambiarContraloresResponseDto,
  })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, type: HttpErrorDto })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, type: HttpErrorDto })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, type: HttpErrorDto })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, type: HttpErrorDto })
  @ApiResponse({ status: HttpStatus.CONFLICT, type: HttpErrorDto })
  intercambiarContralores(
    @UsuarioActual() sesion: SesionUsuario,
    @Body() dto: IntercambiarContraloresRequestDto,
    @Req() req: Request,
  ): Promise<IntercambiarContraloresResponseDto> {
    return this.personalService.intercambiarContralores(
      sesion,
      dto,
      extraerMetadatosRequest(req),
    );
  }

  @Post('usuarios/:usuarioId/inhabilitar')
  @HttpCode(HttpStatus.OK)
  @ApiParam({ name: 'usuarioId', format: 'uuid' })
  @ApiOperation({
    operationId: 'personalInhabilitarUsuario',
    summary:
      'Inhabilitar cuenta (baja lógica auditable) preservando todo el historial',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Usuario inhabilitado y sesiones revocadas.',
    type: EstadoUsuarioResponseDto,
  })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, type: HttpErrorDto })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, type: HttpErrorDto })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, type: HttpErrorDto })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, type: HttpErrorDto })
  inhabilitarUsuario(
    @UsuarioActual() sesion: SesionUsuario,
    @Param('usuarioId', ParseUUIDPipe) usuarioId: string,
    @Body() dto: InhabilitarUsuarioRequestDto,
    @Req() req: Request,
  ): Promise<EstadoUsuarioResponseDto> {
    return this.personalService.inhabilitarUsuario(
      sesion,
      usuarioId,
      dto,
      extraerMetadatosRequest(req),
    );
  }

  @Post('usuarios/:usuarioId/reactivar')
  @HttpCode(HttpStatus.OK)
  @ApiParam({ name: 'usuarioId', format: 'uuid' })
  @ApiOperation({
    operationId: 'personalReactivarUsuario',
    summary: 'Reactivar cuenta inhabilitada conservando su historial',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Cuenta reactivada con éxito.',
    type: EstadoUsuarioResponseDto,
  })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, type: HttpErrorDto })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, type: HttpErrorDto })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, type: HttpErrorDto })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, type: HttpErrorDto })
  @ApiResponse({ status: HttpStatus.CONFLICT, type: HttpErrorDto })
  reactivarUsuario(
    @UsuarioActual() sesion: SesionUsuario,
    @Param('usuarioId', ParseUUIDPipe) usuarioId: string,
    @Body() dto: ReactivarUsuarioRequestDto,
    @Req() req: Request,
  ): Promise<EstadoUsuarioResponseDto> {
    return this.personalService.reactivarUsuario(
      sesion,
      usuarioId,
      dto,
      extraerMetadatosRequest(req),
    );
  }

  @Post('usuarios/:usuarioId/enviar-recuperacion')
  @HttpCode(HttpStatus.OK)
  @ApiParam({ name: 'usuarioId', format: 'uuid' })
  @ApiOperation({
    operationId: 'personalEnviarRecuperacion',
    summary:
      'Enviar enlace de recuperación de contraseña asistido por Jefatura',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Enlace de recuperación enviado al correo del usuario.',
    type: MensajeOperacionResponseDto,
  })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, type: HttpErrorDto })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, type: HttpErrorDto })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, type: HttpErrorDto })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, type: HttpErrorDto })
  enviarRecuperacion(
    @UsuarioActual() sesion: SesionUsuario,
    @Param('usuarioId', ParseUUIDPipe) usuarioId: string,
    @Req() req: Request,
  ): Promise<MensajeOperacionResponseDto> {
    return this.personalService.enviarRecuperacion(
      sesion,
      usuarioId,
      extraerMetadatosRequest(req),
    );
  }

  @Get('usuarios/:usuarioId/historial-centros')
  @ApiParam({ name: 'usuarioId', format: 'uuid' })
  @ApiOperation({
    operationId: 'personalGetHistorialCentros',
    summary:
      'Consultar historial inmutable de adscripciones a centros de un usuario',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description:
      'Línea de tiempo de entradas y salidas por Centro Universitario.',
    type: HistorialCentrosResponseDto,
  })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED, type: HttpErrorDto })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, type: HttpErrorDto })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, type: HttpErrorDto })
  obtenerHistorialCentros(
    @UsuarioActual() sesion: SesionUsuario,
    @Param('usuarioId', ParseUUIDPipe) usuarioId: string,
  ): Promise<HistorialCentrosResponseDto> {
    return this.personalService.obtenerHistorialCentros(sesion, usuarioId);
  }
}
