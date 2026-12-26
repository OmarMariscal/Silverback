import { CodigoDeViolacion } from '@domain/codigos/codigo-violado.enum';
import { RecursoNoEncontradoException } from '@domain/excepciones/recurso-no-encontrado.exception';
import { ReglaNegocioException } from '@domain/excepciones/regla-negocio.exception';
import { ValidacionIntegridadException } from '@domain/excepciones/validacion-integridad.exception';
import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';

const STATUS_POR_CODIGO: Partial<Record<CodigoDeViolacion, HttpStatus>> = {
  // 401 Unauthorized
  [CodigoDeViolacion.CREDENCIALES_INVALIDAS]: HttpStatus.UNAUTHORIZED,
  [CodigoDeViolacion.CUENTA_INACTIVA]: HttpStatus.UNAUTHORIZED,
  [CodigoDeViolacion.SESION_REVOCADA]: HttpStatus.UNAUTHORIZED,
  [CodigoDeViolacion.TOKEN_INVALIDO_O_EXPIRADO]: HttpStatus.UNAUTHORIZED,

  // 403 Forbidden
  [CodigoDeViolacion.ROL_INVALIDO]: HttpStatus.FORBIDDEN,
  [CodigoDeViolacion.ACCESO_DENEGADO]: HttpStatus.FORBIDDEN,
  [CodigoDeViolacion.SIN_CENTRO_ASIGNADO]: HttpStatus.FORBIDDEN,

  // 409 Conflict
  [CodigoDeViolacion.ENTIDAD_REPETIDA]: HttpStatus.CONFLICT,
  [CodigoDeViolacion.CONFLICTO_CONCURRENCIA]: HttpStatus.CONFLICT,
  [CodigoDeViolacion.CONFIRMACION_SALVEDADES_REQUERIDA]: HttpStatus.CONFLICT,
  [CodigoDeViolacion.CORREO_YA_REGISTRADO]: HttpStatus.CONFLICT,
  [CodigoDeViolacion.USUARIO_EXISTENTE_INACTIVO]: HttpStatus.CONFLICT,
  [CodigoDeViolacion.INVITACION_PENDIENTE_EXISTENTE]: HttpStatus.CONFLICT,
  [CodigoDeViolacion.CENTRO_CON_CONTRALOR_ACTIVO]: HttpStatus.CONFLICT,

  // 429 Too Many Requests
  [CodigoDeViolacion.CUENTA_BLOQUEADA_TEMPORALMENTE]:
    HttpStatus.TOO_MANY_REQUESTS,
};

const ERROR_POR_STATUS: Partial<Record<HttpStatus, string>> = {
  [HttpStatus.BAD_REQUEST]: 'Bad Request',
  [HttpStatus.UNAUTHORIZED]: 'Unauthorized',
  [HttpStatus.FORBIDDEN]: 'Forbidden',
  [HttpStatus.NOT_FOUND]: 'Not Found',
  [HttpStatus.CONFLICT]: 'Conflict',
  [HttpStatus.TOO_MANY_REQUESTS]: 'Too Many Requests',
};

@Catch(
  ReglaNegocioException,
  ValidacionIntegridadException,
  RecursoNoEncontradoException,
)
export class DominioExceptionFilter implements ExceptionFilter {
  catch(
    exception:
      | ReglaNegocioException
      | ValidacionIntegridadException
      | RecursoNoEncontradoException,
    host: ArgumentsHost,
  ) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    if (exception instanceof RecursoNoEncontradoException) {
      const status = HttpStatus.NOT_FOUND;
      return response.status(status).json({
        statusCode: status,
        message: exception.message,
        error: ERROR_POR_STATUS[status],
      });
    }

    if (exception instanceof ValidacionIntegridadException) {
      const status = HttpStatus.BAD_REQUEST;
      return response.status(status).json({
        statusCode: status,
        message: exception.message,
        error: ERROR_POR_STATUS[status],
        errores: exception.Errores,
      });
    }

    if (exception instanceof ReglaNegocioException) {
      const status =
        STATUS_POR_CODIGO[exception.codigoViolado] ?? HttpStatus.BAD_REQUEST;

      return response.status(status).json({
        statusCode: status,
        message: exception.message,
        error: ERROR_POR_STATUS[status] ?? 'Bad Request',
        violationCode: exception.codigoViolado,
        ...(exception.detalles !== undefined
          ? { detalles: exception.detalles }
          : {}),
      });
    }
  }
}
