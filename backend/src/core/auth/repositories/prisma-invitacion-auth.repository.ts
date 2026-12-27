import { PrismaService } from '@database/prisma.service';
import { EstadoInvitacion } from '@domain/personal/estado-invitacion.enum';
import { InvitacionEntity } from '@domain/personal/invitacion.entity';
import { TransactionHandle } from '@domain/shared/transaction.interface';
import { Injectable } from '@nestjs/common';
import {
  EstadoInvitacion as PrismaEstadoInvitacion,
  EstadoUsuario as PrismaEstadoUsuario,
  Prisma,
} from '@prisma/client';
import { InvitacionAuthRecord } from '../interfaces/invitacion-auth-record.interface';
import { IInvitacionAuthRepository } from '../interfaces/invitacion-auth-repository.interface';
import { MAPA_ROL_PRISMA_A_DOMINIO } from '../utils/auth-enums.util';

const MAPA_ESTADO_INVITACION_PRISMA_A_DOMINIO: Record<
  PrismaEstadoInvitacion,
  EstadoInvitacion
> = {
  [PrismaEstadoInvitacion.PENDIENTE]: EstadoInvitacion.PENDIENTE,
  [PrismaEstadoInvitacion.ACEPTADA]: EstadoInvitacion.ACEPTADA,
  [PrismaEstadoInvitacion.REVOCADA]: EstadoInvitacion.REVOCADA,
  [PrismaEstadoInvitacion.EXPIRADA]: EstadoInvitacion.EXPIRADA,
};

@Injectable()
export class PrismaInvitacionAuthRepository implements IInvitacionAuthRepository {
  constructor(private readonly prisma: PrismaService) {}

  private obtenerCliente(
    tx?: TransactionHandle,
  ): Prisma.TransactionClient | PrismaService {
    return (tx as Prisma.TransactionClient | undefined) ?? this.prisma;
  }

  async buscarPorTokenHash(
    tokenHash: string,
    tx?: TransactionHandle,
  ): Promise<InvitacionAuthRecord | null> {
    const row = await this.obtenerCliente(tx).invitacionUsuario.findUnique({
      where: { token_hash: tokenHash },
      select: {
        id: true,
        correo: true,
        nombre_completo: true,
        rol: true,
        centro_id: true,
        estado: true,
        token_hash: true,
        expira_en: true,
        invitado_por_usuario_id: true,
        usuario_creado_id: true,
        fecha_creacion: true,
        fecha_aceptacion: true,
        fecha_revocacion: true,
        centro: {
          select: {
            id: true,
            clave: true,
            nombre: true,
            activo: true,
            contralor: {
              select: {
                usuario: {
                  select: {
                    id: true,
                    nombre_completo: true,
                    estado: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!row) {
      return null;
    }

    const entity = new InvitacionEntity(
      row.id,
      row.correo,
      row.nombre_completo,
      MAPA_ROL_PRISMA_A_DOMINIO[row.rol],
      row.centro_id,
      MAPA_ESTADO_INVITACION_PRISMA_A_DOMINIO[row.estado],
      row.token_hash,
      row.expira_en,
      row.invitado_por_usuario_id,
      row.usuario_creado_id,
      row.fecha_creacion,
      row.fecha_aceptacion,
      row.fecha_revocacion,
    );

    const contralorUsuario = row.centro?.contralor?.usuario;
    const contralorActivo =
      contralorUsuario && contralorUsuario.estado === PrismaEstadoUsuario.ACTIVO
        ? contralorUsuario
        : null;

    return {
      entity,
      centro: row.centro
        ? {
            id: row.centro.id,
            clave: row.centro.clave,
            nombre: row.centro.nombre,
          }
        : null,
      centroActivo: row.centro ? row.centro.activo : null,
      contralorActivoUsuarioId: contralorActivo?.id ?? null,
      contralorActivoNombre: contralorActivo?.nombre_completo ?? null,
    };
  }

  async marcarAceptadaCondicional(
    invitacionId: string,
    usuarioCreadoId: string,
    ahora: Date,
    tx?: TransactionHandle,
  ): Promise<boolean> {
    const result = await this.obtenerCliente(tx).invitacionUsuario.updateMany({
      where: {
        id: invitacionId,
        estado: PrismaEstadoInvitacion.PENDIENTE,
        expira_en: { gt: ahora },
      },
      data: {
        estado: PrismaEstadoInvitacion.ACEPTADA,
        usuario_creado_id: usuarioCreadoId,
        fecha_aceptacion: ahora,
      },
    });

    return result.count === 1;
  }
}
