import { EstadoInvitacion } from '@domain/personal/estado-invitacion.enum';
import { EstadoInvitacion as PrismaEstadoInvitacion } from '@prisma/client';

export const MAPA_ESTADO_INVITACION_PRISMA_A_DOMINIO: Record<
  PrismaEstadoInvitacion,
  EstadoInvitacion
> = {
  [PrismaEstadoInvitacion.PENDIENTE]: EstadoInvitacion.PENDIENTE,
  [PrismaEstadoInvitacion.ACEPTADA]: EstadoInvitacion.ACEPTADA,
  [PrismaEstadoInvitacion.REVOCADA]: EstadoInvitacion.REVOCADA,
  [PrismaEstadoInvitacion.EXPIRADA]: EstadoInvitacion.EXPIRADA,
};

export const MAPA_ESTADO_INVITACION_DOMINIO_A_PRISMA: Record<
  EstadoInvitacion,
  PrismaEstadoInvitacion
> = {
  [EstadoInvitacion.PENDIENTE]: PrismaEstadoInvitacion.PENDIENTE,
  [EstadoInvitacion.ACEPTADA]: PrismaEstadoInvitacion.ACEPTADA,
  [EstadoInvitacion.REVOCADA]: PrismaEstadoInvitacion.REVOCADA,
  [EstadoInvitacion.EXPIRADA]: PrismaEstadoInvitacion.EXPIRADA,
};
