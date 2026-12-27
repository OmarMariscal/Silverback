import { SesionUsuario } from '@core/interfaces/sesion-usuario.interface';
import { PrismaService } from '@database/prisma.service';
import { CodigoDeViolacion } from '@domain/codigos/codigo-violado.enum';
import { ReglaNegocioException } from '@domain/excepciones/regla-negocio.exception';
import { Roles } from '@domain/roles/roles.enum';
import { ExecutionContext } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import {
  EstadoUsuario as PrismaEstadoUsuario,
  RolUsuario as PrismaRolUsuario,
} from '@prisma/client';
import { JwtAuthGuard } from './jwt.guard';

interface MockRequest {
  method: string;
  headers: Record<string, string | undefined>;
  cookies: Record<string, string | undefined>;
  user?: SesionUsuario;
}

interface UsuarioDbFixture {
  id: string;
  correo: string;
  nombre_completo: string;
  rol: PrismaRolUsuario;
  estado: PrismaEstadoUsuario;
  token_version: number;
  jefa: { id: string } | null;
  contralor: {
    id: string;
    centro_id: string | null;
    centro: { id: string; clave: string; nombre: string } | null;
  } | null;
  auditor: {
    id: string;
    centro_id: string | null;
    centro: { id: string; clave: string; nombre: string } | null;
  } | null;
  sesiones?: Array<{
    id: string;
    revocado_en: Date | null;
    expira_en: Date;
  }>;
}

function crearContextoMock(request: MockRequest): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => request,
    }),
    getHandler: () => (() => undefined) as (...args: never[]) => void,
    getClass: () => class DummyController {},
  } as unknown as ExecutionContext;
}

function crearUsuarioContralorFixture(
  overrides: Partial<UsuarioDbFixture> = {},
): UsuarioDbFixture {
  return {
    id: 'user-contralor-1',
    correo: 'contralor@academicos.udg.mx',
    nombre_completo: 'Mtro. Braulio Vicente',
    rol: PrismaRolUsuario.CONTRALOR,
    estado: PrismaEstadoUsuario.ACTIVO,
    token_version: 2,
    jefa: null,
    contralor: {
      id: 'perfil-contralor-1',
      centro_id: 'centro-cucei',
      centro: {
        id: 'centro-cucei',
        clave: 'CUCEI',
        nombre: 'Centro Universitario de Ciencias Exactas e Ingenierías',
      },
    },
    auditor: null,
    sesiones: [
      {
        id: 'sesion-1',
        revocado_en: null,
        expira_en: new Date(Date.now() + 3_600_000),
      },
    ],
    ...overrides,
  };
}

async function esperarViolacion(
  promesa: Promise<boolean>,
  codigoEsperado: CodigoDeViolacion,
): Promise<void> {
  await expect(promesa).rejects.toMatchObject({
    name: ReglaNegocioException.name,
    codigoViolado: codigoEsperado,
  });
}

describe('JwtAuthGuard', () => {
  let verifyAsyncMock: jest.Mock;
  let findUniqueMock: jest.Mock;
  let getAllAndOverrideMock: jest.Mock;
  let guard: JwtAuthGuard;

  beforeEach(() => {
    process.env.NODE_ENV = 'development';

    verifyAsyncMock = jest.fn().mockResolvedValue({
      sub: 'user-contralor-1',
      rol: Roles.CONTRALOR,
      tv: 2,
      sid: 'sesion-1',
    });

    findUniqueMock = jest
      .fn()
      .mockResolvedValue(crearUsuarioContralorFixture());

    getAllAndOverrideMock = jest.fn().mockReturnValue(false);

    const jwtService = {
      verifyAsync: verifyAsyncMock,
    } as unknown as JwtService;
    const prisma = {
      usuario: { findUnique: findUniqueMock },
    } as unknown as PrismaService;
    const configService = {
      get: jest.fn((clave: string, fallback?: string) =>
        clave === 'JWT_ACCESS_SECRET' ? 'secret-de-prueba-seguro' : fallback,
      ),
    } as unknown as ConfigService;
    const reflector = {
      getAllAndOverride: getAllAndOverrideMock,
    } as unknown as Reflector;

    guard = new JwtAuthGuard(jwtService, prisma, configService, reflector);
  });

  it('rechaza headers x-mock-role y x-mock-user-id incluso en development', async () => {
    const request: MockRequest = {
      method: 'GET',
      headers: {
        'x-mock-role': 'CONTRALOR',
        'x-mock-user-id': 'a8f99f0d-c949-4feb-b849-44a5305e2f45',
      },
      cookies: {},
    };

    await esperarViolacion(
      guard.canActivate(crearContextoMock(request)),
      CodigoDeViolacion.TOKEN_INVALIDO_O_EXPIRADO,
    );
    expect(verifyAsyncMock).not.toHaveBeenCalled();
    expect(findUniqueMock).not.toHaveBeenCalled();
  });

  it('extrae el token desde cookie sb_access_token con prioridad sobre Bearer', async () => {
    const request: MockRequest = {
      method: 'GET',
      headers: { authorization: 'Bearer token-bearer' },
      cookies: { sb_access_token: 'token-cookie' },
    };

    const permitido = await guard.canActivate(crearContextoMock(request));

    expect(permitido).toBe(true);
    expect(verifyAsyncMock).toHaveBeenCalledWith('token-cookie', {
      secret: 'secret-de-prueba-seguro',
    });
    expect(request.user?.usuario_id).toBe('user-contralor-1');
    expect(request.user?.centro_clave).toBe('CUCEI');
  });

  it('usa Authorization Bearer como fallback y omite validación CSRF en mutaciones', async () => {
    const request: MockRequest = {
      method: 'POST',
      headers: { authorization: 'Bearer token-bearer' },
      cookies: {},
    };

    const permitido = await guard.canActivate(crearContextoMock(request));

    expect(permitido).toBe(true);
    expect(verifyAsyncMock).toHaveBeenCalledWith('token-bearer', {
      secret: 'secret-de-prueba-seguro',
    });
  });

  it('rechaza con TOKEN_INVALIDO_O_EXPIRADO cuando falta token, falla la firma o no existe usuario', async () => {
    const sinToken: MockRequest = {
      method: 'GET',
      headers: {},
      cookies: {},
    };
    await esperarViolacion(
      guard.canActivate(crearContextoMock(sinToken)),
      CodigoDeViolacion.TOKEN_INVALIDO_O_EXPIRADO,
    );

    verifyAsyncMock.mockRejectedValueOnce(new Error('jwt expired'));
    const firmaInvalida: MockRequest = {
      method: 'GET',
      headers: {},
      cookies: { sb_access_token: 'expirado' },
    };
    await esperarViolacion(
      guard.canActivate(crearContextoMock(firmaInvalida)),
      CodigoDeViolacion.TOKEN_INVALIDO_O_EXPIRADO,
    );

    findUniqueMock.mockResolvedValueOnce(null);
    const usuarioInexistente: MockRequest = {
      method: 'GET',
      headers: {},
      cookies: { sb_access_token: 'valido' },
    };
    await esperarViolacion(
      guard.canActivate(crearContextoMock(usuarioInexistente)),
      CodigoDeViolacion.TOKEN_INVALIDO_O_EXPIRADO,
    );
  });

  it('rechaza con CUENTA_INACTIVA si el usuario está INACTIVO en BD', async () => {
    findUniqueMock.mockResolvedValueOnce(
      crearUsuarioContralorFixture({ estado: PrismaEstadoUsuario.INACTIVO }),
    );
    const request: MockRequest = {
      method: 'GET',
      headers: {},
      cookies: { sb_access_token: 'token-cookie' },
    };

    await esperarViolacion(
      guard.canActivate(crearContextoMock(request)),
      CodigoDeViolacion.CUENTA_INACTIVA,
    );
  });

  it('rechaza con SESION_REVOCADA si token_version cambió o la sesión fue revocada', async () => {
    findUniqueMock.mockResolvedValueOnce(
      crearUsuarioContralorFixture({ token_version: 3 }),
    );
    const versionDistinta: MockRequest = {
      method: 'GET',
      headers: {},
      cookies: { sb_access_token: 'token-cookie' },
    };
    await esperarViolacion(
      guard.canActivate(crearContextoMock(versionDistinta)),
      CodigoDeViolacion.SESION_REVOCADA,
    );

    findUniqueMock.mockResolvedValueOnce(
      crearUsuarioContralorFixture({
        sesiones: [
          {
            id: 'sesion-1',
            revocado_en: new Date(),
            expira_en: new Date(Date.now() + 3_600_000),
          },
        ],
      }),
    );
    const sesionRevocada: MockRequest = {
      method: 'GET',
      headers: {},
      cookies: { sb_access_token: 'token-cookie' },
    };
    await esperarViolacion(
      guard.canActivate(crearContextoMock(sesionRevocada)),
      CodigoDeViolacion.SESION_REVOCADA,
    );
  });

  it('bloquea con SIN_CENTRO_ASIGNADO sin @AllowWithoutCenter y permite con el decorador o roles de gobernanza', async () => {
    findUniqueMock.mockResolvedValueOnce(
      crearUsuarioContralorFixture({
        contralor: {
          id: 'perfil-contralor-1',
          centro_id: null,
          centro: null,
        },
      }),
    );
    const sinDecorador: MockRequest = {
      method: 'GET',
      headers: {},
      cookies: { sb_access_token: 'token-cookie' },
    };
    await esperarViolacion(
      guard.canActivate(crearContextoMock(sinDecorador)),
      CodigoDeViolacion.SIN_CENTRO_ASIGNADO,
    );

    getAllAndOverrideMock.mockReturnValueOnce(true);
    findUniqueMock.mockResolvedValueOnce(
      crearUsuarioContralorFixture({
        contralor: {
          id: 'perfil-contralor-1',
          centro_id: null,
          centro: null,
        },
      }),
    );
    const conDecorador: MockRequest = {
      method: 'GET',
      headers: {},
      cookies: { sb_access_token: 'token-cookie' },
    };
    expect(await guard.canActivate(crearContextoMock(conDecorador))).toBe(true);
    expect(conDecorador.user?.centro_id).toBeNull();

    findUniqueMock.mockResolvedValueOnce(
      crearUsuarioContralorFixture({
        rol: PrismaRolUsuario.JEFA,
        jefa: { id: 'perfil-jefa-1' },
        contralor: null,
      }),
    );
    const jefaRequest: MockRequest = {
      method: 'GET',
      headers: {},
      cookies: { sb_access_token: 'token-cookie' },
    };
    expect(await guard.canActivate(crearContextoMock(jefaRequest))).toBe(true);
    expect(jefaRequest.user?.rol).toBe(Roles.JEFA);

    findUniqueMock.mockResolvedValueOnce(
      crearUsuarioContralorFixture({
        rol: PrismaRolUsuario.CONTRALOR_GENERAL,
        contralor: null,
      }),
    );
    const cgRequest: MockRequest = {
      method: 'GET',
      headers: {},
      cookies: { sb_access_token: 'token-cookie' },
    };
    expect(await guard.canActivate(crearContextoMock(cgRequest))).toBe(true);
    expect(cgRequest.user?.rol).toBe(Roles.CONTRALOR_GENERAL);
    expect(cgRequest.user?.perfil_id).toBeNull();
  });

  it('exige X-Requested-With: Silverback en mutaciones por cookie y lo omite en GET', async () => {
    const mutacionSinHeader: MockRequest = {
      method: 'POST',
      headers: {},
      cookies: { sb_access_token: 'token-cookie' },
    };
    await esperarViolacion(
      guard.canActivate(crearContextoMock(mutacionSinHeader)),
      CodigoDeViolacion.ACCESO_DENEGADO,
    );

    const mutacionHeaderInvalido: MockRequest = {
      method: 'PATCH',
      headers: { 'x-requested-with': 'Otro' },
      cookies: { sb_access_token: 'token-cookie' },
    };
    await esperarViolacion(
      guard.canActivate(crearContextoMock(mutacionHeaderInvalido)),
      CodigoDeViolacion.ACCESO_DENEGADO,
    );

    const mutacionValida: MockRequest = {
      method: 'DELETE',
      headers: { 'x-requested-with': 'Silverback' },
      cookies: { sb_access_token: 'token-cookie' },
    };
    expect(await guard.canActivate(crearContextoMock(mutacionValida))).toBe(
      true,
    );

    const getSinHeader: MockRequest = {
      method: 'GET',
      headers: {},
      cookies: { sb_access_token: 'token-cookie' },
    };
    expect(await guard.canActivate(crearContextoMock(getSinHeader))).toBe(true);
  });

  it('hidrata rol y centro en vivo desde BD aunque el JWT traiga un rol previo', async () => {
    verifyAsyncMock.mockResolvedValueOnce({
      sub: 'user-contralor-1',
      rol: Roles.AUDITOR,
      tv: 2,
      sid: 'sesion-1',
    });
    findUniqueMock.mockResolvedValueOnce(
      crearUsuarioContralorFixture({
        contralor: {
          id: 'perfil-contralor-1',
          centro_id: 'centro-cucea',
          centro: {
            id: 'centro-cucea',
            clave: 'CUCEA',
            nombre:
              'Centro Universitario de Ciencias Económico Administrativas',
          },
        },
      }),
    );

    const request: MockRequest = {
      method: 'GET',
      headers: {},
      cookies: { sb_access_token: 'token-cookie' },
    };

    expect(await guard.canActivate(crearContextoMock(request))).toBe(true);
    expect(request.user?.rol).toBe(Roles.CONTRALOR);
    expect(request.user?.centro_id).toBe('centro-cucea');
    expect(request.user?.centro_clave).toBe('CUCEA');
    expect(request.user?.actor.rol).toBe(Roles.CONTRALOR);
  });
});
