import { TransactionHandle } from '@domain/shared/transaction.interface';
import { CrearSesionParams } from './crear-sesion-params.interface';
import { SesionAuthRecord } from './sesion-auth-record.interface';

export const SESION_USUARIO_REPOSITORY_TOKEN = Symbol(
  'SESION_USUARIO_REPOSITORY_TOKEN',
);

export interface ISesionUsuarioRepository {
  crearSesion(
    params: CrearSesionParams,
    tx?: TransactionHandle,
  ): Promise<{ id: string }>;

  buscarPorTokenHash(
    tokenHash: string,
    tx?: TransactionHandle,
  ): Promise<SesionAuthRecord | null>;

  obtenerRecordarDispositivo(
    sesionId: string,
    tx?: TransactionHandle,
  ): Promise<boolean>;

  marcarReemplazadaCondicional(
    sesionId: string,
    reemplazadoPorId: string,
    ahora: Date,
    tx?: TransactionHandle,
  ): Promise<boolean>;

  revocarSesionPorId(
    sesionId: string,
    usuarioId: string,
    ahora: Date,
    tx?: TransactionHandle,
  ): Promise<void>;

  revocarSesionPorTokenHash(
    tokenHash: string,
    ahora: Date,
    tx?: TransactionHandle,
  ): Promise<void>;

  revocarFamilia(
    familiaId: string,
    ahora: Date,
    tx?: TransactionHandle,
  ): Promise<void>;

  revocarTodasDeUsuario(
    usuarioId: string,
    ahora: Date,
    tx?: TransactionHandle,
  ): Promise<void>;
}
