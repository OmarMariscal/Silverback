import { Roles } from '@domain/roles/roles.enum';
import { TransactionHandle } from '@domain/shared/transaction.interface';
import { CrearInvitacionPersistenciaParams } from './crear-invitacion-persistencia-params.interface';

export const PERSONAL_REPOSITORY_TOKEN = Symbol('PERSONAL_REPOSITORY_TOKEN');

export interface IPersonalRepository {
  crearInvitacion(
    params: CrearInvitacionPersistenciaParams,
    tx: TransactionHandle,
  ): Promise<void>;

  actualizarReenvioInvitacionCondicional(
    invitacionId: string,
    nuevoTokenHash: string,
    nuevaExpiracion: Date,
    ahora: Date,
    tx: TransactionHandle,
  ): Promise<boolean>;

  revocarInvitacionCondicional(
    invitacionId: string,
    fechaRevocacion: Date,
    tx: TransactionHandle,
  ): Promise<boolean>;

  actualizarCentroPerfil(
    rol: Roles,
    perfilId: string,
    centroId: string | null,
    tx: TransactionHandle,
  ): Promise<void>;

  intercambiarCentrosContralores(
    contralorAPerfilId: string,
    centroAId: string,
    contralorBPerfilId: string,
    centroBId: string,
    tx: TransactionHandle,
  ): Promise<void>;

  cerrarHistorialesAbiertos(
    usuarioId: string,
    fechaFin: Date,
    tx: TransactionHandle,
  ): Promise<void>;

  abrirHistorialAsignacion(
    usuarioId: string,
    centroId: string,
    rol: Roles,
    fechaInicio: Date,
    motivo: string | null,
    asignadoPorUsuarioId: string,
    tx: TransactionHandle,
  ): Promise<void>;

  incrementarTokenVersion(
    usuarioId: string,
    tx: TransactionHandle,
  ): Promise<void>;

  desvincularAuditorDePoasEditables(
    auditorPerfilId: string,
    centroId: string,
    tx: TransactionHandle,
  ): Promise<number>;

  inhabilitarUsuario(
    usuarioId: string,
    motivoBaja: string,
    fechaBaja: Date,
    dadoDeBajaPorId: string,
    tx: TransactionHandle,
  ): Promise<void>;

  reactivarUsuario(usuarioId: string, tx: TransactionHandle): Promise<void>;

  revocarTodasSesionesDeUsuario(
    usuarioId: string,
    ahora: Date,
    tx: TransactionHandle,
  ): Promise<void>;

  invalidarTokensRecuperacionPendientes(
    usuarioId: string,
    ahora: Date,
    tx: TransactionHandle,
  ): Promise<void>;

  crearTokenRecuperacion(
    usuarioId: string,
    tokenHash: string,
    expiraEn: Date,
    solicitadoPorUsuarioId: string,
    tx: TransactionHandle,
  ): Promise<void>;
}
