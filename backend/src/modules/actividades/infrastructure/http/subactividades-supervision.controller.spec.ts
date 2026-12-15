import { HttpStatus } from '@nestjs/common';
import { HTTP_CODE_METADATA } from '@nestjs/common/constants';
import { Test, TestingModule } from '@nestjs/testing';
import { PERMISOS_KEY } from '@core/decorators/roles.decorador';
import type { SesionUsuario } from '@core/interfaces/sesion-usuario.interface';
import { crearActor } from '@domain/roles/actor.factory';
import { Permisos } from '@domain/roles/permisos.enum';
import { Roles } from '@domain/roles/roles.enum';
import { SubactividadesSupervisionService } from '../../application/subactividades-supervision.service';
import { DictaminarAutorizacionRequestDto } from '../../dto/request/dictaminar-autorizacion.request.dto';
import { DictaminarDevolucionRequestDto } from '../../dto/request/dictaminar-devolucion.request.dto';
import { SubactividadesSupervisionController } from './subactividades-supervision.controller';

describe('SubactividadesSupervisionController', () => {
  let controller: SubactividadesSupervisionController;
  let service: {
    getVistaSupervision: jest.Mock;
    devolverSubActividad: jest.Mock;
    autorizarSubActividad: jest.Mock;
  };

  const mockJefa: SesionUsuario = {
    usuario_id: '22222222-2222-4222-8222-222222222222',
    perfil_id: 'perfil-jefa-1',
    rol: Roles.JEFA,
    actor: crearActor(Roles.JEFA),
  };

  const subActividadId = '3fa85f64-5717-4562-b3fc-2c963f66afa6';

  beforeEach(async () => {
    service = {
      getVistaSupervision: jest.fn(),
      devolverSubActividad: jest.fn(),
      autorizarSubActividad: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [SubactividadesSupervisionController],
      providers: [
        {
          provide: SubactividadesSupervisionService,
          useValue: service,
        },
      ],
    }).compile();

    controller = module.get<SubactividadesSupervisionController>(
      SubactividadesSupervisionController,
    );
  });

  it('debe estar definido', () => {
    expect(controller).toBeDefined();
  });

  it('debe configurar @HttpCode(HttpStatus.OK) en ambos POST y permiso GESTIONAR_SUPERVISION_SUBACTIVIDADES en los 3 endpoints', () => {
    const getVistaHandler = Object.getOwnPropertyDescriptor(
      SubactividadesSupervisionController.prototype,
      'getVistaSupervision',
    )?.value as object;
    const devolverHandler = Object.getOwnPropertyDescriptor(
      SubactividadesSupervisionController.prototype,
      'devolverSubActividad',
    )?.value as object;
    const autorizarHandler = Object.getOwnPropertyDescriptor(
      SubactividadesSupervisionController.prototype,
      'autorizarSubActividad',
    )?.value as object;

    expect(Reflect.getMetadata(HTTP_CODE_METADATA, devolverHandler)).toBe(
      HttpStatus.OK,
    );
    expect(Reflect.getMetadata(HTTP_CODE_METADATA, autorizarHandler)).toBe(
      HttpStatus.OK,
    );

    expect(Reflect.getMetadata(PERMISOS_KEY, getVistaHandler)).toEqual([
      Permisos.GESTIONAR_SUPERVISION_SUBACTIVIDADES,
    ]);
    expect(Reflect.getMetadata(PERMISOS_KEY, devolverHandler)).toEqual([
      Permisos.GESTIONAR_SUPERVISION_SUBACTIVIDADES,
    ]);
    expect(Reflect.getMetadata(PERMISOS_KEY, autorizarHandler)).toEqual([
      Permisos.GESTIONAR_SUPERVISION_SUBACTIVIDADES,
    ]);
  });

  it('debe delegar getVistaSupervision al servicio', async () => {
    const mockResponse = { meta_cabecera: { permite_dictamen: true } };
    service.getVistaSupervision.mockResolvedValue(mockResponse);

    const result = await controller.getVistaSupervision(
      mockJefa,
      subActividadId,
    );

    expect(service.getVistaSupervision).toHaveBeenCalledWith({
      usuarioActual: mockJefa,
      subActividadId,
    });
    expect(result).toBe(mockResponse);
  });

  it('debe delegar devolverSubActividad al servicio', async () => {
    const dto = new DictaminarDevolucionRequestDto();
    dto.entrega_id = 'e3333333-aaaa-4bbb-8ccc-dddddddddddd';
    const mockResponse = { estado_nuevo: 'DEVUELTA' };
    service.devolverSubActividad.mockResolvedValue(mockResponse);

    const result = await controller.devolverSubActividad(
      mockJefa,
      subActividadId,
      dto,
    );

    expect(service.devolverSubActividad).toHaveBeenCalledWith({
      usuarioActual: mockJefa,
      subActividadId,
      dto,
    });
    expect(result).toBe(mockResponse);
  });

  it('debe delegar autorizarSubActividad al servicio', async () => {
    const dto = new DictaminarAutorizacionRequestDto();
    dto.entrega_id = 'e3333333-aaaa-4bbb-8ccc-dddddddddddd';
    const mockResponse = {
      estado_nuevo: 'CONCLUIDA',
      porcentaje_global_actividad: 100,
    };
    service.autorizarSubActividad.mockResolvedValue(mockResponse);

    const result = await controller.autorizarSubActividad(
      mockJefa,
      subActividadId,
      dto,
    );

    expect(service.autorizarSubActividad).toHaveBeenCalledWith({
      usuarioActual: mockJefa,
      subActividadId,
      dto,
    });
    expect(result).toBe(mockResponse);
  });
});
