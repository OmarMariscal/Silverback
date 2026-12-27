import { TransactionHandle } from '@domain/shared/transaction.interface';
import { CrearUsuarioConPerfilParams } from './crear-usuario-con-perfil-params.interface';
import { UsuarioAuthRecord } from './usuario-auth-record.interface';

export const AUTH_USUARIO_REPOSITORY_TOKEN = Symbol(
  'AUTH_USUARIO_REPOSITORY_TOKEN',
);

export interface IAuthUsuarioRepository {
  buscarPorCorreo(
    correo: string,
    tx?: TransactionHandle,
  ): Promise<UsuarioAuthRecord | null>;

  buscarPorId(
    usuarioId: string,
    tx?: TransactionHandle,
  ): Promise<UsuarioAuthRecord | null>;

  registrarFalloLogin(
    usuarioId: string,
    intentosFallidos: number,
    bloqueadoHasta: Date | null,
    tx?: TransactionHandle,
  ): Promise<void>;

  registrarAccesoExitoso(
    usuarioId: string,
    ahora: Date,
    tx?: TransactionHandle,
  ): Promise<void>;

  actualizarPasswordIncrementandoVersion(
    usuarioId: string,
    passwordEncriptada: string,
    reiniciarBloqueo: boolean,
    tx?: TransactionHandle,
  ): Promise<number>;

  incrementarTokenVersion(
    usuarioId: string,
    tx?: TransactionHandle,
  ): Promise<number>;

  crearUsuarioConPerfil(
    params: CrearUsuarioConPerfilParams,
    tx?: TransactionHandle,
  ): Promise<UsuarioAuthRecord>;
}
