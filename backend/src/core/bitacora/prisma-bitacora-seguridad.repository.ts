import { IBitacoraSeguridadPort } from '@core/interfaces/bitacora/bitacora-seguridad-port.interface';
import { RegistrarEventoSeguridadParams } from '@core/interfaces/bitacora/registrar-evento-seguridad-params.interface';
import { TipoEventoSeguridad } from '@core/interfaces/bitacora/tipo-evento-seguridad.enum';
import { PrismaService } from '@database/prisma.service';
import { TransactionHandle } from '@domain/shared/transaction.interface';
import { Injectable } from '@nestjs/common';
import {
  Prisma,
  TipoEventoSeguridad as PrismaTipoEventoSeguridad,
} from '@prisma/client';

const MAPA_EVENTO_A_PRISMA: Record<
  TipoEventoSeguridad,
  PrismaTipoEventoSeguridad
> = {
  [TipoEventoSeguridad.LOGIN_EXITOSO]: PrismaTipoEventoSeguridad.LOGIN_EXITOSO,
  [TipoEventoSeguridad.LOGIN_FALLIDO]: PrismaTipoEventoSeguridad.LOGIN_FALLIDO,
  [TipoEventoSeguridad.CUENTA_BLOQUEADA]:
    PrismaTipoEventoSeguridad.CUENTA_BLOQUEADA,
  [TipoEventoSeguridad.LOGOUT]: PrismaTipoEventoSeguridad.LOGOUT,
  [TipoEventoSeguridad.LOGOUT_GLOBAL]: PrismaTipoEventoSeguridad.LOGOUT_GLOBAL,
  [TipoEventoSeguridad.REFRESH_REUSO_DETECTADO]:
    PrismaTipoEventoSeguridad.REFRESH_REUSO_DETECTADO,
  [TipoEventoSeguridad.PASSWORD_CAMBIADO]:
    PrismaTipoEventoSeguridad.PASSWORD_CAMBIADO,
  [TipoEventoSeguridad.RECUPERACION_SOLICITADA]:
    PrismaTipoEventoSeguridad.RECUPERACION_SOLICITADA,
  [TipoEventoSeguridad.RECUPERACION_COMPLETADA]:
    PrismaTipoEventoSeguridad.RECUPERACION_COMPLETADA,
  [TipoEventoSeguridad.INVITACION_ENVIADA]:
    PrismaTipoEventoSeguridad.INVITACION_ENVIADA,
  [TipoEventoSeguridad.INVITACION_REENVIADA]:
    PrismaTipoEventoSeguridad.INVITACION_REENVIADA,
  [TipoEventoSeguridad.INVITACION_REVOCADA]:
    PrismaTipoEventoSeguridad.INVITACION_REVOCADA,
  [TipoEventoSeguridad.INVITACION_ACEPTADA]:
    PrismaTipoEventoSeguridad.INVITACION_ACEPTADA,
  [TipoEventoSeguridad.USUARIO_TRASLADADO]:
    PrismaTipoEventoSeguridad.USUARIO_TRASLADADO,
  [TipoEventoSeguridad.CONTRALORES_INTERCAMBIADOS]:
    PrismaTipoEventoSeguridad.CONTRALORES_INTERCAMBIADOS,
  [TipoEventoSeguridad.USUARIO_INHABILITADO]:
    PrismaTipoEventoSeguridad.USUARIO_INHABILITADO,
  [TipoEventoSeguridad.USUARIO_REACTIVADO]:
    PrismaTipoEventoSeguridad.USUARIO_REACTIVADO,
  [TipoEventoSeguridad.CENTRO_CREADO]: PrismaTipoEventoSeguridad.CENTRO_CREADO,
  [TipoEventoSeguridad.CENTRO_JEFA_ASIGNADA]:
    PrismaTipoEventoSeguridad.CENTRO_JEFA_ASIGNADA,
};

@Injectable()
export class PrismaBitacoraSeguridadRepository implements IBitacoraSeguridadPort {
  constructor(private readonly prisma: PrismaService) {}

  async registrarEvento(
    params: RegistrarEventoSeguridadParams,
    tx?: TransactionHandle,
  ): Promise<void> {
    const client = (tx as Prisma.TransactionClient | undefined) ?? this.prisma;
    const detalles =
      params.detalles === null
        ? Prisma.JsonNull
        : params.detalles === undefined
          ? undefined
          : (params.detalles as Prisma.InputJsonValue);

    await client.bitacoraSeguridad.create({
      data: {
        evento: MAPA_EVENTO_A_PRISMA[params.evento],
        actor_usuario_id: params.actorUsuarioId ?? null,
        objetivo_usuario_id: params.objetivoUsuarioId ?? null,
        centro_id: params.centroId ?? null,
        ip_origen: params.ipOrigen ?? null,
        user_agent: params.userAgent ?? null,
        ...(detalles !== undefined ? { detalles } : {}),
      },
    });
  }
}
