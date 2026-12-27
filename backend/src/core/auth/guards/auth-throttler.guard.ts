import { CodigoDeViolacion } from '@domain/codigos/codigo-violado.enum';
import { ReglaNegocioException } from '@domain/excepciones/regla-negocio.exception';
import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

@Injectable()
export class AuthThrottlerGuard extends ThrottlerGuard {
  protected override throwThrottlingException(): Promise<void> {
    return Promise.reject(
      new ReglaNegocioException(
        'Demasiadas solicitudes. Espera unos minutos antes de reintentar.',
        CodigoDeViolacion.CUENTA_BLOQUEADA_TEMPORALMENTE,
      ),
    );
  }
}
