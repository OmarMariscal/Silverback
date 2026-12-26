import { JwtAuthGuard } from '@core/guards/jwt.guard';
import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthThrottlerGuard } from './guards/auth-throttler.guard';

describe('AuthController', () => {
  let controller: AuthController;

  beforeEach(async () => {
    const authServiceMock = {
      login: jest.fn(),
      obtenerSesionActual: jest.fn(),
      refresh: jest.fn(),
      logout: jest.fn(),
      logoutAll: jest.fn(),
      cambiarPassword: jest.fn(),
      solicitarRecuperacion: jest.fn(),
      validarTokenRecuperacion: jest.fn(),
      restablecerPassword: jest.fn(),
      validarInvitacion: jest.fn(),
      aceptarInvitacion: jest.fn(),
      getAccessMaxAgeMs: jest.fn().mockReturnValue(900_000),
      isProduction: jest.fn().mockReturnValue(false),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: authServiceMock }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(AuthThrottlerGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
