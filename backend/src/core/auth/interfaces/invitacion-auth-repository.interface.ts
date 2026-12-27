import { TransactionHandle } from '@domain/shared/transaction.interface';
import { InvitacionAuthRecord } from './invitacion-auth-record.interface';

export const INVITACION_AUTH_REPOSITORY_TOKEN = Symbol(
  'INVITACION_AUTH_REPOSITORY_TOKEN',
);

export interface IInvitacionAuthRepository {
  buscarPorTokenHash(
    tokenHash: string,
    tx?: TransactionHandle,
  ): Promise<InvitacionAuthRecord | null>;

  marcarAceptadaCondicional(
    invitacionId: string,
    usuarioCreadoId: string,
    ahora: Date,
    tx?: TransactionHandle,
  ): Promise<boolean>;
}
