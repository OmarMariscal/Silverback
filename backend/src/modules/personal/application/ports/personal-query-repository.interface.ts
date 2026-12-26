import { ContextoSeguridadUsuario } from '@core/interfaces/contexto-seguridad-usuario.interface';
import { EstadoInvitacion } from '@domain/personal/estado-invitacion.enum';
import { TransactionHandle } from '@domain/shared/transaction.interface';
import { CentroDestinoRecord } from './centro-destino-record.interface';
import { CentroPersonalRecord } from './centro-personal-record.interface';
import { HistorialAdscripcionRecord } from './historial-adscripcion-record.interface';
import { InvitacionPersonalRecord } from './invitacion-personal-record.interface';
import { UsuarioGestionRecord } from './usuario-gestion-record.interface';
import { UsuarioInhabilitadoRecord } from './usuario-inhabilitado-record.interface';
import { UsuarioSinCentroRecord } from './usuario-sin-centro-record.interface';

export const PERSONAL_QUERY_REPOSITORY_TOKEN = Symbol(
  'PERSONAL_QUERY_REPOSITORY_TOKEN',
);

export interface IPersonalQueryRepository {
  obtenerCentrosActivosResumen(
    ctx: ContextoSeguridadUsuario,
  ): Promise<CentroPersonalRecord[]>;

  obtenerUsuariosSinCentroResumen(
    ctx: ContextoSeguridadUsuario,
  ): Promise<UsuarioSinCentroRecord[]>;

  obtenerUsuariosInhabilitadosResumen(
    ctx: ContextoSeguridadUsuario,
  ): Promise<UsuarioInhabilitadoRecord[]>;

  contarInvitacionesPendientes(ctx: ContextoSeguridadUsuario): Promise<number>;

  listarInvitaciones(
    ctx: ContextoSeguridadUsuario,
    estado: EstadoInvitacion,
  ): Promise<InvitacionPersonalRecord[]>;

  buscarInvitacionPorId(
    invitacionId: string,
    tx?: TransactionHandle,
  ): Promise<InvitacionPersonalRecord | null>;

  existeInvitacionPendientePorCorreo(
    correo: string,
    tx?: TransactionHandle,
  ): Promise<boolean>;

  buscarCentroDestinoPorId(
    centroId: string,
    tx?: TransactionHandle,
  ): Promise<CentroDestinoRecord | null>;

  buscarUsuarioPorCorreo(
    correo: string,
    tx?: TransactionHandle,
  ): Promise<UsuarioGestionRecord | null>;

  buscarUsuarioPorId(
    usuarioId: string,
    tx?: TransactionHandle,
  ): Promise<UsuarioGestionRecord | null>;

  obtenerJefaUsuarioIdDeUltimoHistorial(
    usuarioId: string,
    tx?: TransactionHandle,
  ): Promise<{ tieneHistorial: boolean; jefaUsuarioId: string | null }>;

  obtenerHistorialCentrosDeUsuario(
    usuarioId: string,
  ): Promise<HistorialAdscripcionRecord[]>;
}
