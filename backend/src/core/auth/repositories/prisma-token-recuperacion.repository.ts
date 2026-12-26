import { PrismaService } from '@database/prisma.service';
import { TransactionHandle } from '@domain/shared/transaction.interface';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TokenRecuperacionRecord } from '../interfaces/token-recuperacion-record.interface';
import { ITokenRecuperacionRepository } from '../interfaces/token-recuperacion-repository.interface';
import {
  mapearUsuarioAuthRecord,
  SELECT_USUARIO_AUTH,
} from '../utils/prisma-usuario-auth-select.util';

@Injectable()
export class PrismaTokenRecuperacionRepository implements ITokenRecuperacionRepository {
  constructor(private readonly prisma: PrismaService) {}

  private obtenerCliente(
    tx?: TransactionHandle,
  ): Prisma.TransactionClient | PrismaService {
    return (tx as Prisma.TransactionClient | undefined) ?? this.prisma;
  }

  async invalidarPendientesDeUsuario(
    usuarioId: string,
    ahora: Date,
    tx?: TransactionHandle,
  ): Promise<void> {
    await this.obtenerCliente(tx).tokenRecuperacion.updateMany({
      where: {
        usuario_id: usuarioId,
        usado_en: null,
      },
      data: { usado_en: ahora },
    });
  }

  async crearToken(
    usuarioId: string,
    tokenHash: string,
    expiraEn: Date,
    solicitadoPorUsuarioId: string | null,
    tx?: TransactionHandle,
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

  async buscarPorTokenHash(
    tokenHash: string,
    tx?: TransactionHandle,
  ): Promise<TokenRecuperacionRecord | null> {
    const row = await this.obtenerCliente(tx).tokenRecuperacion.findUnique({
      where: { token_hash: tokenHash },
      select: {
        id: true,
        usuario_id: true,
        token_hash: true,
        expira_en: true,
        usado_en: true,
        usuario: { select: SELECT_USUARIO_AUTH },
      },
    });

    if (!row) {
      return null;
    }

    return {
      id: row.id,
      usuarioId: row.usuario_id,
      tokenHash: row.token_hash,
      expiraEn: row.expira_en,
      usadoEn: row.usado_en,
      usuario: mapearUsuarioAuthRecord(row.usuario),
    };
  }

  async consumirCondicional(
    tokenId: string,
    ahora: Date,
    tx?: TransactionHandle,
  ): Promise<boolean> {
    const result = await this.obtenerCliente(tx).tokenRecuperacion.updateMany({
      where: {
        id: tokenId,
        usado_en: null,
        expira_en: { gt: ahora },
      },
      data: { usado_en: ahora },
    });

    return result.count === 1;
  }
}
