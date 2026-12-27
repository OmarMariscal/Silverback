import { MAPA_ROL_DOMINIO_A_PRISMA } from '@core/auth/utils/auth-enums.util';
import { CodigoDeViolacion } from '@domain/codigos/codigo-violado.enum';
import { ReglaNegocioException } from '@domain/excepciones/regla-negocio.exception';
import { Roles } from '@domain/roles/roles.enum';
import { TransactionHandle } from '@domain/shared/transaction.interface';
import { Injectable } from '@nestjs/common';
import {
  EstadoInvitacion as PrismaEstadoInvitacion,
  EstadoPoa,
  EstadoUsuario as PrismaEstadoUsuario,
  Prisma,
} from '@prisma/client';
import { CrearInvitacionPersistenciaParams } from '../../application/ports/crear-invitacion-persistencia-params.interface';
import { IPersonalRepository } from '../../application/ports/personal-repository.interface';
import { MAPA_ESTADO_INVITACION_DOMINIO_A_PRISMA } from '../utils/personal-enums.util';

@Injectable()
export class PrismaPersonalRepository implements IPersonalRepository {
  private obtenerCliente(tx: TransactionHandle): Prisma.TransactionClient {
    return tx as Prisma.TransactionClient;
  }

  async crearInvitacion(
    params: CrearInvitacionPersistenciaParams,
    tx: TransactionHandle,
  ): Promise<void> {
    await this.obtenerCliente(tx).invitacionUsuario.create({
      data: {
        id: params.id,
        correo: params.correo,
        nombre_completo: params.nombreCompleto,
        rol: MAPA_ROL_DOMINIO_A_PRISMA[params.rol],
        centro_id: params.centroId,
        estado: MAPA_ESTADO_INVITACION_DOMINIO_A_PRISMA[params.estado],
        token_hash: params.tokenHash,
        expira_en: params.expiraEn,
        invitado_por_usuario_id: params.invitadoPorUsuarioId,
        fecha_creacion: params.fechaCreacion,
      },
    });
  }

  async actualizarReenvioInvitacionCondicional(
    invitacionId: string,
    nuevoTokenHash: string,
    nuevaExpiracion: Date,
    ahora: Date,
    tx: TransactionHandle,
  ): Promise<boolean> {
    const result = await this.obtenerCliente(tx).invitacionUsuario.updateMany({
      where: {
        id: invitacionId,
        estado: PrismaEstadoInvitacion.PENDIENTE,
        expira_en: { gt: ahora },
      },
      data: {
        token_hash: nuevoTokenHash,
        expira_en: nuevaExpiracion,
      },
    });

    return result.count === 1;
  }

  async revocarInvitacionCondicional(
    invitacionId: string,
    fechaRevocacion: Date,
    tx: TransactionHandle,
  ): Promise<boolean> {
    const result = await this.obtenerCliente(tx).invitacionUsuario.updateMany({
      where: {
        id: invitacionId,
        estado: PrismaEstadoInvitacion.PENDIENTE,
      },
      data: {
        estado: PrismaEstadoInvitacion.REVOCADA,
        fecha_revocacion: fechaRevocacion,
      },
    });

    return result.count === 1;
  }

  async actualizarCentroPerfil(
    rol: Roles,
    perfilId: string,
    centroId: string | null,
    tx: TransactionHandle,
  ): Promise<void> {
    const client = this.obtenerCliente(tx);

    if (rol === Roles.CONTRALOR) {
      await client.contralor.update({
        where: { id: perfilId },
        data: { centro_id: centroId },
      });
      return;
    }

    if (rol === Roles.AUDITOR) {
      await client.auditor.update({
        where: { id: perfilId },
        data: { centro_id: centroId },
      });
      return;
    }

    throw new ReglaNegocioException(
      `El rol ${rol} no dispone de asignación de Centro Universitario.`,
      CodigoDeViolacion.ROL_INVALIDO,
    );
  }

  async intercambiarCentrosContralores(
    contralorAPerfilId: string,
    centroAId: string,
    contralorBPerfilId: string,
    centroBId: string,
    tx: TransactionHandle,
  ): Promise<void> {
    const client = this.obtenerCliente(tx);

    // Intercambio atómico en 3 pasos para evitar colisión P2002 sobre UNIQUE(centro_id)
    await client.contralor.update({
      where: { id: contralorAPerfilId },
      data: { centro_id: null },
    });
    await client.contralor.update({
      where: { id: contralorBPerfilId },
      data: { centro_id: centroAId },
    });
    await client.contralor.update({
      where: { id: contralorAPerfilId },
      data: { centro_id: centroBId },
    });
  }

  async cerrarHistorialesAbiertos(
    usuarioId: string,
    fechaFin: Date,
    tx: TransactionHandle,
  ): Promise<void> {
    await this.obtenerCliente(tx).historialAsignacionCentro.updateMany({
      where: {
        usuario_id: usuarioId,
        fecha_fin: null,
      },
      data: { fecha_fin: fechaFin },
    });
  }

  async abrirHistorialAsignacion(
    usuarioId: string,
    centroId: string,
    rol: Roles,
    fechaInicio: Date,
    motivo: string | null,
    asignadoPorUsuarioId: string,
    tx: TransactionHandle,
  ): Promise<void> {
    await this.obtenerCliente(tx).historialAsignacionCentro.create({
      data: {
        usuario_id: usuarioId,
        centro_id: centroId,
        rol: MAPA_ROL_DOMINIO_A_PRISMA[rol],
        fecha_inicio: fechaInicio,
        fecha_fin: null,
        motivo,
        asignado_por_usuario_id: asignadoPorUsuarioId,
      },
    });
  }

  async incrementarTokenVersion(
    usuarioId: string,
    tx: TransactionHandle,
  ): Promise<void> {
    await this.obtenerCliente(tx).usuario.update({
      where: { id: usuarioId },
      data: { token_version: { increment: 1 } },
    });
  }

  async desvincularAuditorDePoasEditables(
    auditorPerfilId: string,
    centroId: string,
    tx: TransactionHandle,
  ): Promise<number> {
    const result = await this.obtenerCliente(tx).actividadAuditor.deleteMany({
      where: {
        auditor_id: auditorPerfilId,
        actividad: {
          poa: {
            centro_id: centroId,
            estado: { in: [EstadoPoa.BORRADOR, EstadoPoa.DEVUELTA] },
          },
        },
      },
    });

    return result.count;
  }

  async inhabilitarUsuario(
    usuarioId: string,
    motivoBaja: string,
    fechaBaja: Date,
    dadoDeBajaPorId: string,
    tx: TransactionHandle,
  ): Promise<void> {
    await this.obtenerCliente(tx).usuario.update({
      where: { id: usuarioId },
      data: {
        estado: PrismaEstadoUsuario.INACTIVO,
        motivo_baja: motivoBaja,
        fecha_baja: fechaBaja,
        dado_de_baja_por_id: dadoDeBajaPorId,
        token_version: { increment: 1 },
      },
    });
  }

  async reactivarUsuario(
    usuarioId: string,
    tx: TransactionHandle,
  ): Promise<void> {
    await this.obtenerCliente(tx).usuario.update({
      where: { id: usuarioId },
      data: {
        estado: PrismaEstadoUsuario.ACTIVO,
        intentos_fallidos: 0,
        bloqueado_hasta: null,
        fecha_baja: null,
        motivo_baja: null,
        dado_de_baja_por_id: null,
        token_version: { increment: 1 },
      },
    });
  }

  async revocarTodasSesionesDeUsuario(
    usuarioId: string,
    ahora: Date,
    tx: TransactionHandle,
  ): Promise<void> {
    await this.obtenerCliente(tx).sesionUsuario.updateMany({
      where: {
        usuario_id: usuarioId,
        revocado_en: null,
      },
      data: { revocado_en: ahora },
    });
  }

  async invalidarTokensRecuperacionPendientes(
    usuarioId: string,
    ahora: Date,
    tx: TransactionHandle,
  ): Promise<void> {
    await this.obtenerCliente(tx).tokenRecuperacion.updateMany({
      where: {
        usuario_id: usuarioId,
        usado_en: null,
      },
      data: { usado_en: ahora },
    });
  }

  async crearTokenRecuperacion(
    usuarioId: string,
    tokenHash: string,
    expiraEn: Date,
    solicitadoPorUsuarioId: string,
    tx: TransactionHandle,
  ): Promise<void> {
    await this.obtenerCliente(tx).tokenRecuperacion.create({
      data: {
        usuario_id: usuarioId,
        token_hash: tokenHash,
        expira_en: expiraEn,
        solicitado_por_usuario_id: solicitadoPorUsuarioId,
      },
    });
  }
}
