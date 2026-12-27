import { PrismaService } from '@database/prisma.service';
import { Roles } from '@domain/roles/roles.enum';
import { TransactionHandle } from '@domain/shared/transaction.interface';
import { Injectable } from '@nestjs/common';
import { EstadoUsuario as PrismaEstadoUsuario, Prisma } from '@prisma/client';
import { IAuthUsuarioRepository } from '../interfaces/auth-usuario-repository.interface';
import { CrearUsuarioConPerfilParams } from '../interfaces/crear-usuario-con-perfil-params.interface';
import { UsuarioAuthRecord } from '../interfaces/usuario-auth-record.interface';
import { MAPA_ROL_DOMINIO_A_PRISMA } from '../utils/auth-enums.util';
import {
  mapearUsuarioAuthRecord,
  SELECT_USUARIO_AUTH,
} from '../utils/prisma-usuario-auth-select.util';

@Injectable()
export class PrismaAuthUsuarioRepository implements IAuthUsuarioRepository {
  constructor(private readonly prisma: PrismaService) {}

  private obtenerCliente(
    tx?: TransactionHandle,
  ): Prisma.TransactionClient | PrismaService {
    return (tx as Prisma.TransactionClient | undefined) ?? this.prisma;
  }

  async buscarPorCorreo(
    correo: string,
    tx?: TransactionHandle,
  ): Promise<UsuarioAuthRecord | null> {
    const row = await this.obtenerCliente(tx).usuario.findUnique({
      where: { correo },
      select: SELECT_USUARIO_AUTH,
    });

    return row ? mapearUsuarioAuthRecord(row) : null;
  }

  async buscarPorId(
    usuarioId: string,
    tx?: TransactionHandle,
  ): Promise<UsuarioAuthRecord | null> {
    const row = await this.obtenerCliente(tx).usuario.findUnique({
      where: { id: usuarioId },
      select: SELECT_USUARIO_AUTH,
    });

    return row ? mapearUsuarioAuthRecord(row) : null;
  }

  async registrarFalloLogin(
    usuarioId: string,
    intentosFallidos: number,
    bloqueadoHasta: Date | null,
    tx?: TransactionHandle,
  ): Promise<void> {
    await this.obtenerCliente(tx).usuario.update({
      where: { id: usuarioId },
      data: {
        intentos_fallidos: intentosFallidos,
        bloqueado_hasta: bloqueadoHasta,
      },
    });
  }

  async registrarAccesoExitoso(
    usuarioId: string,
    ahora: Date,
    tx?: TransactionHandle,
  ): Promise<void> {
    await this.obtenerCliente(tx).usuario.update({
      where: { id: usuarioId },
      data: {
        intentos_fallidos: 0,
        bloqueado_hasta: null,
        ultimo_acceso: ahora,
      },
    });
  }

  async actualizarPasswordIncrementandoVersion(
    usuarioId: string,
    passwordEncriptada: string,
    reiniciarBloqueo: boolean,
    tx?: TransactionHandle,
  ): Promise<number> {
    const updated = await this.obtenerCliente(tx).usuario.update({
      where: { id: usuarioId },
      data: {
        password_encriptada: passwordEncriptada,
        token_version: { increment: 1 },
        ...(reiniciarBloqueo
          ? { intentos_fallidos: 0, bloqueado_hasta: null }
          : {}),
      },
      select: { token_version: true },
    });

    return updated.token_version;
  }

  async incrementarTokenVersion(
    usuarioId: string,
    tx?: TransactionHandle,
  ): Promise<number> {
    const updated = await this.obtenerCliente(tx).usuario.update({
      where: { id: usuarioId },
      data: {
        token_version: { increment: 1 },
      },
      select: { token_version: true },
    });

    return updated.token_version;
  }

  async crearUsuarioConPerfil(
    params: CrearUsuarioConPerfilParams,
    tx?: TransactionHandle,
  ): Promise<UsuarioAuthRecord> {
    const client = this.obtenerCliente(tx);
    const rolPrisma = MAPA_ROL_DOMINIO_A_PRISMA[params.rol];

    const usuario = await client.usuario.create({
      data: {
        nombre_completo: params.nombreCompleto,
        correo: params.correo,
        password_encriptada: params.passwordEncriptada,
        rol: rolPrisma,
        estado: PrismaEstadoUsuario.ACTIVO,
        token_version: 0,
        ultimo_acceso: params.ahora,
      },
      select: { id: true },
    });

    if (params.rol === Roles.JEFA) {
      await client.jefa.create({
        data: { usuario_id: usuario.id },
      });
    } else if (params.rol === Roles.CONTRALOR) {
      await client.contralor.create({
        data: {
          usuario_id: usuario.id,
          centro_id: params.centroId,
        },
      });
    } else if (params.rol === Roles.AUDITOR) {
      await client.auditor.create({
        data: {
          usuario_id: usuario.id,
          centro_id: params.centroId,
        },
      });
    }

    if (params.centroId !== null) {
      await client.historialAsignacionCentro.create({
        data: {
          usuario_id: usuario.id,
          centro_id: params.centroId,
          rol: rolPrisma,
          fecha_inicio: params.ahora,
          fecha_fin: null,
          motivo: 'Alta por aceptación de invitación',
          asignado_por_usuario_id: params.asignadoPorUsuarioId,
        },
      });
    }

    const hidratado = await client.usuario.findUniqueOrThrow({
      where: { id: usuario.id },
      select: SELECT_USUARIO_AUTH,
    });

    return mapearUsuarioAuthRecord(hidratado);
  }
}
