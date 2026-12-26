import { TransactionHandle } from '@domain/shared/transaction.interface';
import { TokenRecuperacionRecord } from './token-recuperacion-record.interface';

export const TOKEN_RECUPERACION_REPOSITORY_TOKEN = Symbol(
  'TOKEN_RECUPERACION_REPOSITORY_TOKEN',
);

export interface ITokenRecuperacionRepository {
  invalidarPendientesDeUsuario(
    usuarioId: string,
    ahora: Date,
    tx?: TransactionHandle,
  ): Promise<void>;

  crearToken(
    usuarioId: string,
    tokenHash: string,
    expiraEn: Date,
    solicitadoPorUsuarioId: string | null,
    tx?: TransactionHandle,
  ): Promise<void>;

  buscarPorTokenHash(
    tokenHash: string,
    tx?: TransactionHandle,
  ): Promise<TokenRecuperacionRecord | null>;

  consumirCondicional(
    tokenId: string,
    ahora: Date,
    tx?: TransactionHandle,
  ): Promise<boolean>;
}
