import { PrismaService } from '@database/prisma.service';
import { TransactionHandle } from '@domain/shared/transaction.interface';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CrearSesionParams } from '../interfaces/crear-sesion-params.interface';
import { SesionAuthRecord } from '../interfaces/sesion-auth-record.interface';
import { ISesionUsuarioRepository } from '../interfaces/sesion-usuario-repository.interface';
import {
  mapearUsuarioAuthRecord,
  SELECT_USUARIO_AUTH,
} from '../utils/prisma-usuario-auth-select.util';

@Injectable()
export class PrismaSesionUsuarioRepository implements ISesionUsuarioRepository {
  constructor(private readonly prisma: PrismaService) {}

  private obtenerCliente(
    tx?: TransactionHandle,
  ): Prisma.TransactionClient | PrismaService {
    return (tx as Prisma.TransactionClient | undefined) ?? this.prisma;
  }

  async crearSesion(
    params: CrearSesionParams,
    tx?: TransactionHandle,
  ): Promise<{ id: string }> {
    return this.obtenerCliente(tx).sesionUsuario.create({
      data: {
        ...(params.id ? { id: params.id } : {}),
        usuario_id: params.usuarioId,
        familia_id: params.familiaId,
        token_hash: params.tokenHash,
        recordar_dispositivo: params.recordarDispositivo,
        user_agent: params.userAgent,
        ip_origen: params.ipOrigen,
        expira_en: params.expiraEn,
      },
      select: { id: true },
    });
  }

  async buscarPorTokenHash(
    tokenHash: string,
    tx?: TransactionHandle,
  ): Promise<SesionAuthRecord | null> {
    const row = await this.obtenerCliente(tx).sesionUsuario.findUnique({
      where: { token_hash: tokenHash },
      select: {
        id: true,
        usuario_id: true,
        familia_id: true,
        token_hash: true,
        recordar_dispositivo: true,
        expira_en: true,
        revocado_en: true,
        reemplazado_por_id: true,
        usuario: { select: SELECT_USUARIO_AUTH },
      },
    });

    if (!row) {
      return null;
    }

    return {
      id: row.id,
      usuarioId: row.usuario_id,
      familiaId: row.familia_id,
      tokenHash: row.token_hash,
      recordarDispositivo: row.recordar_dispositivo,
      expiraEn: row.expira_en,
      revocadoEn: row.revocado_en,
      reemplazadoPorId: row.reemplazado_por_id,
      usuario: mapearUsuarioAuthRecord(row.usuario),
    };
  }

  async obtenerRecordarDispositivo(
    sesionId: string,
    tx?: TransactionHandle,
  ): Promise<boolean> {
    const row = await this.obtenerCliente(tx).sesionUsuario.findUnique({
      where: { id: sesionId },
      select: { recordar_dispositivo: true },
    });

    return row?.recordar_dispositivo ?? false;
  }

  async marcarReemplazadaCondicional(
    sesionId: string,
    reemplazadoPorId: string,
    ahora: Date,
    tx?: TransactionHandle,
  ): Promise<boolean> {
    const result = await this.obtenerCliente(tx).sesionUsuario.updateMany({
      where: {
        id: sesionId,
        revocado_en: null,
        reemplazado_por_id: null,
      },
      data: {
        revocado_en: ahora,
        reemplazado_por_id: reemplazadoPorId,
      },
    });

    return result.count === 1;
  }

  async revocarSesionPorId(
    sesionId: string,
    usuarioId: string,
    ahora: Date,
    tx?: TransactionHandle,
  ): Promise<void> {
    await this.obtenerCliente(tx).sesionUsuario.updateMany({
      where: {
        id: sesionId,
        usuario_id: usuarioId,
        revocado_en: null,
      },
      data: { revocado_en: ahora },
    });
  }

  async revocarSesionPorTokenHash(
    tokenHash: string,
    ahora: Date,
    tx?: TransactionHandle,
  ): Promise<void> {
    await this.obtenerCliente(tx).sesionUsuario.updateMany({
      where: {
        token_hash: tokenHash,
        revocado_en: null,
      },
      data: { revocado_en: ahora },
    });
  }

  async revocarFamilia(
    familiaId: string,
    ahora: Date,
    tx?: TransactionHandle,
  ): Promise<void> {
    await this.obtenerCliente(tx).sesionUsuario.updateMany({
      where: {
        familia_id: familiaId,
        revocado_en: null,
      },
      data: { revocado_en: ahora },
    });
  }

  async revocarTodasDeUsuario(
    usuarioId: string,
    ahora: Date,
    tx?: TransactionHandle,
  ): Promise<void> {
    await this.obtenerCliente(tx).sesionUsuario.updateMany({
      where: {
        usuario_id: usuarioId,
        revocado_en: null,
      },
      data: { revocado_en: ahora },
    });
  }
}
