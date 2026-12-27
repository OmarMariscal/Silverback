import { PERMISOS_KEY } from '@core/decorators/roles.decorador';
import { JwtAuthGuard } from '@core/guards/jwt.guard';
import { PermisosGuard } from '@core/guards/roles.guard';
import { Permisos } from '@domain/roles/permisos.enum';
import { HttpStatus } from '@nestjs/common';
import { HTTP_CODE_METADATA } from '@nestjs/common/constants';
import { Test, TestingModule } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PersonalService } from '../../application/personal.service';
import { CambiarCentroUsuarioRequestDto } from '../../dto/request/cambiar-centro-usuario.request.dto';
import { InhabilitarUsuarioRequestDto } from '../../dto/request/inhabilitar-usuario.request.dto';
import { PersonalController } from './personal.controller';

function obtenerHandlerMetadata(
  nombreMetodo: keyof PersonalController,
): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(
    PersonalController.prototype,
    nombreMetodo,
  );
  const handler = descriptor?.value as object | undefined;
  if (!handler) {
    throw new Error(
      `Handler '${nombreMetodo}' no encontrado en PersonalController.`,
    );
  }
  return Reflect.getMetadata(HTTP_CODE_METADATA, handler);
}

describe('PersonalController', () => {
  let controller: PersonalController;

  beforeEach(async () => {
    const personalServiceMock = {
      obtenerResumen: jest.fn(),
      listarInvitaciones: jest.fn(),
      crearInvitacion: jest.fn(),
      reenviarInvitacion: jest.fn(),
      revocarInvitacion: jest.fn(),
      cambiarCentroUsuario: jest.fn(),
      intercambiarContralores: jest.fn(),
      inhabilitarUsuario: jest.fn(),
      reactivarUsuario: jest.fn(),
      enviarRecuperacion: jest.fn(),
      obtenerHistorialCentros: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [PersonalController],
      providers: [{ provide: PersonalService, useValue: personalServiceMock }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(PermisosGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<PersonalController>(PersonalController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('declara GESTIONAR_PERSONAL_JURISDICCION a nivel de controlador', () => {
    const permisos: unknown = Reflect.getMetadata(
      PERMISOS_KEY,
      PersonalController,
    );
    expect(permisos).toEqual([Permisos.GESTIONAR_PERSONAL_JURISDICCION]);
  });

  it('declara HttpCode 200 en los 6 POST que responden OK y 201 en crearInvitacion', () => {
    const metodos200: Array<keyof PersonalController> = [
      'reenviarInvitacion',
      'revocarInvitacion',
      'intercambiarContralores',
      'inhabilitarUsuario',
      'reactivarUsuario',
      'enviarRecuperacion',
    ];

    for (const nombreMetodo of metodos200) {
      expect(obtenerHandlerMetadata(nombreMetodo)).toBe(HttpStatus.OK);
    }

    expect(obtenerHandlerMetadata('crearInvitacion')).toBe(HttpStatus.CREATED);
  });

  describe('validación DTO de CambiarCentroUsuarioRequestDto', () => {
    it('rechaza {} cuando falta centro_id', async () => {
      const dto = plainToInstance(CambiarCentroUsuarioRequestDto, {});
      const errores = await validate(dto, {
        whitelist: true,
        forbidNonWhitelisted: true,
      });

      expect(errores.length).toBeGreaterThan(0);
      expect(errores[0].property).toBe('centro_id');
    });

    it('acepta { centro_id: null } para dejar sin centro', async () => {
      const dto = plainToInstance(CambiarCentroUsuarioRequestDto, {
        centro_id: null,
      });
      const errores = await validate(dto, {
        whitelist: true,
        forbidNonWhitelisted: true,
      });

      expect(errores).toHaveLength(0);
    });

    it('acepta UUID válido y rechaza cadena inválida', async () => {
      const valido = plainToInstance(CambiarCentroUsuarioRequestDto, {
        centro_id: '33333333-3333-4333-8333-333333333333',
      });
      const invalido = plainToInstance(CambiarCentroUsuarioRequestDto, {
        centro_id: 'no-es-uuid',
      });

      expect(await validate(valido)).toHaveLength(0);
      expect((await validate(invalido)).length).toBeGreaterThan(0);
    });
  });

  describe('validación DTO de InhabilitarUsuarioRequestDto', () => {
    it('permite pasar motivo_baja corto al servicio para que el dominio emita DATOS_INSUFICIENTES', async () => {
      const dto = plainToInstance(InhabilitarUsuarioRequestDto, {
        motivo_baja: 'corto',
      });
      const errores = await validate(dto);

      expect(errores).toHaveLength(0);
    });
  });
});
