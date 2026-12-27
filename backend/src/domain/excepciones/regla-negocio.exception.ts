import { CodigoDeViolacion } from '@domain/codigos/codigo-violado.enum';

export class ReglaNegocioException extends Error {
  private readonly codigoViolacion: CodigoDeViolacion;
  private readonly _detalles?: Record<string, unknown>;

  constructor(
    message: string,
    codigoViolacion: CodigoDeViolacion,
    detalles?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'ReglaNegocioException';
    this.codigoViolacion = codigoViolacion;
    this._detalles = detalles;

    Object.setPrototypeOf(this, ReglaNegocioException.prototype);
  }

  get codigoViolado(): CodigoDeViolacion {
    return this.codigoViolacion;
  }

  get detalles(): Record<string, unknown> | undefined {
    return this._detalles;
  }
}
