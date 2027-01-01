import { HttpErrorDto } from '@core/common/dto/response/http-error.dto';
import { RequirePermissions } from '@core/decorators/roles.decorador';
import { UsuarioActual } from '@core/decorators/usuario-actual.decorador';
import { JwtAuthGuard } from '@core/guards/jwt.guard';
import { PermisosGuard } from '@core/guards/roles.guard';
import type { SesionUsuario } from '@core/interfaces/sesion-usuario.interface';
import { Permisos } from '@domain/roles/permisos.enum';
import { CentrosService } from '@modules/centros/application/centros.service';
import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  ActualizarCentroRequestDto,
  AsignarJefaCentroRequestDto,
  CrearCentroRequestDto,
} from '../../dto/request/centros-gestion.request.dto';
import { PoaDeCentroQueryDto } from '../../dto/request/poa-de-centro.query.dto';
import {
  CentroGestionItemDto,
  CentrosGestionListResponseDto,
} from '../../dto/response/centros-gestion.response.dto';
import { PoaDeCentroResponseDto } from '../../dto/response/poa-de-centro.response.dto';

@ApiTags('Centros')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermisosGuard)
@Controller('centros')
export class CentrosController {
  constructor(private readonly centrosService: CentrosService) {}

  @ApiOperation({
    summary:
      'Listar todos los Centros Universitarios con su Jefatura y titular (Rol CONTRALOR_GENERAL)',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    type: CentrosGestionListResponseDto,
  })
  @RequirePermissions(Permisos.GESTIONAR_CENTROS_UNIVERSITARIOS)
  @Get()
  async listarCentrosGlobal(): Promise<CentrosGestionListResponseDto> {
    return await this.centrosService.listarCentrosGlobal();
  }

  @ApiOperation({
    summary: 'Registrar un nuevo Centro Universitario (Rol CONTRALOR_GENERAL)',
  })
  @ApiResponse({ status: HttpStatus.CREATED, type: CentroGestionItemDto })
  @ApiResponse({ status: HttpStatus.CONFLICT, type: HttpErrorDto })
  @RequirePermissions(Permisos.GESTIONAR_CENTROS_UNIVERSITARIOS)
  @Post()
  async crearCentro(
    @UsuarioActual() usuarioActual: SesionUsuario,
    @Body() dto: CrearCentroRequestDto,
  ): Promise<CentroGestionItemDto> {
    return await this.centrosService.crearCentro(usuarioActual, dto);
  }

  @ApiOperation({
    summary:
      'Editar datos base o vigencia de un Centro Universitario (Rol CONTRALOR_GENERAL)',
  })
  @ApiResponse({ status: HttpStatus.OK, type: CentroGestionItemDto })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, type: HttpErrorDto })
  @ApiResponse({ status: HttpStatus.CONFLICT, type: HttpErrorDto })
  @RequirePermissions(Permisos.GESTIONAR_CENTROS_UNIVERSITARIOS)
  @Patch(':centroId')
  async actualizarCentro(
    @UsuarioActual() usuarioActual: SesionUsuario,
    @Param('centroId', ParseUUIDPipe) centroId: string,
    @Body() dto: ActualizarCentroRequestDto,
  ): Promise<CentroGestionItemDto> {
    return await this.centrosService.actualizarCentro(
      usuarioActual,
      centroId,
      dto,
    );
  }

  @ApiOperation({
    summary:
      'Asignar o retirar la Jefa Titular responsable de un Centro Universitario (Rol CONTRALOR_GENERAL)',
  })
  @ApiResponse({ status: HttpStatus.OK, type: CentroGestionItemDto })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, type: HttpErrorDto })
  @RequirePermissions(Permisos.GESTIONAR_CENTROS_UNIVERSITARIOS)
  @Patch(':centroId/jefa')
  async asignarJefaCentro(
    @UsuarioActual() usuarioActual: SesionUsuario,
    @Param('centroId', ParseUUIDPipe) centroId: string,
    @Body() dto: AsignarJefaCentroRequestDto,
  ): Promise<CentroGestionItemDto> {
    return await this.centrosService.asignarJefaCentro(
      usuarioActual,
      centroId,
      dto,
    );
  }

  @ApiOperation({
    summary: 'Detalle de la POA de un centro universitario',
    description:
      'Devuelve la POA del centro para el año indicado (o el vigente) con sus actividades. Solo centros bajo la jurisdicción de la Jefa.',
  })
  @ApiResponse({ status: HttpStatus.OK, type: PoaDeCentroResponseDto })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'El centro no tiene POA ese año o no es de su jurisdicción',
    type: HttpErrorDto,
  })
  @RequirePermissions(Permisos.GESTIONAR_SUPERVISION_POA)
  @Get(':centroId/poa')
  async getPoaDeCentro(
    @UsuarioActual() usuarioActual: SesionUsuario,
    @Param('centroId', ParseUUIDPipe) centroId: string,
    @Query() query: PoaDeCentroQueryDto,
  ): Promise<PoaDeCentroResponseDto> {
    return await this.centrosService.getPoaDeCentro({
      usuarioActual,
      centroId,
      anio: query.anio,
    });
  }
}