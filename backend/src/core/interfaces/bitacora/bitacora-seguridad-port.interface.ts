import { TransactionHandle } from '@domain/shared/transaction.interface';
import { RegistrarEventoSeguridadParams } from './registrar-evento-seguridad-params.interface';

export const BITACORA_SEGURIDAD_TOKEN = Symbol('BITACORA_SEGURIDAD_TOKEN');

export interface IBitacoraSeguridadPort {
  /**
   * Registra un evento de seguridad o gobernanza en BitacoraSeguridad.
   * Si se proporciona `tx`, participa atómicamente en la transacción UnitOfWork activa.
   */
  registrarEvento(
    params: RegistrarEventoSeguridadParams,
    tx?: TransactionHandle,
  ): Promise<void>;
}
