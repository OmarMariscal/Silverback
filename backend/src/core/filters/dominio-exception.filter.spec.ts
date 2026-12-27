import { CodigoDeViolacion } from '@domain/codigos/codigo-violado.enum';
import { RecursoNoEncontradoException } from '@domain/excepciones/recurso-no-encontrado.exception';
import { ReglaNegocioException } from '@domain/excepciones/regla-negocio.exception';
import { ValidacionIntegridadException } from '@domain/excepciones/validacion-integridad.exception';
import { ArgumentsHost, HttpStatus } from '@nestjs/common';
import { DominioExceptionFilter } from './dominio-exception.filter';

interface MockResponse {
  status: jest.Mock;
  json: jest.Mock;
}

function crearHostMock(): { host: ArgumentsHost; response: MockResponse } {
  const response: MockResponse = {
    status: jest.fn(),
    json: jest.fn(),
  };
  response.status.mockReturnValue(response);
  response.json.mockReturnValue(response);

  const host = {
    switchToHttp: () => ({
      getResponse: () => response,
    }),
  } as unknown as ArgumentsHost;

  return { host, response };
}

describe('DominioExceptionFilter', () => {
  const filter = new DominioExceptionFilter();

  it('mantiene todos los valores de CodigoDeViolacion en UPPER_SNAKE_CASE sin espacios', () => {
    for (const valor of Object.values(CodigoDeViolacion)) {
      expect(valor).toMatch(/^[A-Z0-9_]+$/);
    }
  });

  it('mapea RecursoNoEncontradoException a 404 Not Found', () => {
    const { host, response } = crearHostMock();

    filter.catch(
      new RecursoNoEncontradoException('POA', 'uuid-poa-1', 'user-1'),
      host,
    );

    expect(response.status).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
    expect(response.json).toHaveBeenCalledWith({
      statusCode: HttpStatus.NOT_FOUND,
      message:
        "El recurso 'POA' con identificador 'uuid-poa-1' no fue encontrado para el usuario user-1.",
      error: 'Not Found',
    });
  });

  it('mapea ValidacionIntegridadException a 400 Bad Request con errores', () => {
    const { host, response } = crearHostMock();
    const errorHijo = new ReglaNegocioException(
      'Falta una actividad',
      CodigoDeViolacion.DATOS_INSUFICIENTES,
    );

    filter.catch(
      new ValidacionIntegridadException('POA incompleto', [errorHijo]),
      host,
    );

    expect(response.status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(response.json).toHaveBeenCalledWith({
      statusCode: HttpStatus.BAD_REQUEST,
      message: 'POA incompleto',
      error: 'Bad Request',
      errores: [errorHijo],
    });
  });

  it.each([
    // 401
    [
      CodigoDeViolacion.CREDENCIALES_INVALIDAS,
      HttpStatus.UNAUTHORIZED,
      'Unauthorized',
    ],
    [
      CodigoDeViolacion.CUENTA_INACTIVA,
      HttpStatus.UNAUTHORIZED,
      'Unauthorized',
    ],
    [
      CodigoDeViolacion.SESION_REVOCADA,
      HttpStatus.UNAUTHORIZED,
      'Unauthorized',
    ],
    [
      CodigoDeViolacion.TOKEN_INVALIDO_O_EXPIRADO,
      HttpStatus.UNAUTHORIZED,
      'Unauthorized',
    ],
    // 403
    [CodigoDeViolacion.ROL_INVALIDO, HttpStatus.FORBIDDEN, 'Forbidden'],
    [CodigoDeViolacion.ACCESO_DENEGADO, HttpStatus.FORBIDDEN, 'Forbidden'],
    [CodigoDeViolacion.SIN_CENTRO_ASIGNADO, HttpStatus.FORBIDDEN, 'Forbidden'],
    // 409
    [CodigoDeViolacion.ENTIDAD_REPETIDA, HttpStatus.CONFLICT, 'Conflict'],
    [CodigoDeViolacion.CONFLICTO_CONCURRENCIA, HttpStatus.CONFLICT, 'Conflict'],
    [
      CodigoDeViolacion.CONFIRMACION_SALVEDADES_REQUERIDA,
      HttpStatus.CONFLICT,
      'Conflict',
    ],
    [CodigoDeViolacion.CORREO_YA_REGISTRADO, HttpStatus.CONFLICT, 'Conflict'],
    [
      CodigoDeViolacion.USUARIO_EXISTENTE_INACTIVO,
      HttpStatus.CONFLICT,
      'Conflict',
    ],
    [
      CodigoDeViolacion.INVITACION_PENDIENTE_EXISTENTE,
      HttpStatus.CONFLICT,
      'Conflict',
    ],
    [
      CodigoDeViolacion.CENTRO_CON_CONTRALOR_ACTIVO,
      HttpStatus.CONFLICT,
      'Conflict',
    ],
    // 429
    [
      CodigoDeViolacion.CUENTA_BLOQUEADA_TEMPORALMENTE,
      HttpStatus.TOO_MANY_REQUESTS,
      'Too Many Requests',
    ],
    // 400
    [CodigoDeViolacion.ESTADO_INVALIDO, HttpStatus.BAD_REQUEST, 'Bad Request'],
    [
      CodigoDeViolacion.DATOS_INSUFICIENTES,
      HttpStatus.BAD_REQUEST,
      'Bad Request',
    ],
    [CodigoDeViolacion.FECHA_INVALIDA, HttpStatus.BAD_REQUEST, 'Bad Request'],
    [CodigoDeViolacion.PASSWORD_DEBIL, HttpStatus.BAD_REQUEST, 'Bad Request'],
    [
      CodigoDeViolacion.DOMINIO_CORREO_NO_PERMITIDO,
      HttpStatus.BAD_REQUEST,
      'Bad Request',
    ],
    [CodigoDeViolacion.ARCHIVO_INVALIDO, HttpStatus.BAD_REQUEST, 'Bad Request'],
    [
      CodigoDeViolacion.ARCHIVO_NO_SUBIDO,
      HttpStatus.BAD_REQUEST,
      'Bad Request',
    ],
  ])('mapea %s a HTTP %s (%s)', (codigo, expectedStatus, expectedError) => {
    const { host, response } = crearHostMock();

    filter.catch(new ReglaNegocioException('Error de dominio', codigo), host);

    expect(response.status).toHaveBeenCalledWith(expectedStatus);
    expect(response.json).toHaveBeenCalledWith({
      statusCode: expectedStatus,
      message: 'Error de dominio',
      error: expectedError,
      violationCode: codigo,
    });
  });

  it('incluye detalles cuando la ReglaNegocioException los proporciona', () => {
    const { host, response } = crearHostMock();
    const detalles = { minutos_restantes: 15 };

    filter.catch(
      new ReglaNegocioException(
        'Cuenta bloqueada',
        CodigoDeViolacion.CUENTA_BLOQUEADA_TEMPORALMENTE,
        detalles,
      ),
      host,
    );

    expect(response.status).toHaveBeenCalledWith(HttpStatus.TOO_MANY_REQUESTS);
    expect(response.json).toHaveBeenCalledWith({
      statusCode: HttpStatus.TOO_MANY_REQUESTS,
      message: 'Cuenta bloqueada',
      error: 'Too Many Requests',
      violationCode: CodigoDeViolacion.CUENTA_BLOQUEADA_TEMPORALMENTE,
      detalles,
    });
  });
});
