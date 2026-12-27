import { EstadoUsuario } from '@domain/personal/estado-usuario.enum';
import { crearActor } from '@domain/roles/actor.factory';
import {
  EstadoUsuario as PrismaEstadoUsuario,
  RolUsuario as PrismaRolUsuario,
} from '@prisma/client';
import { Roles } from '@domain/roles/roles.enum';

export const MAPA_ROL_PRISMA_A_DOMINIO: Record<PrismaRolUsuario, Roles> = {
  [PrismaRolUsuario.CONTRALOR_GENERAL]: Roles.CONTRALOR_GENERAL,
  [PrismaRolUsuario.JEFA]: Roles.JEFA,
  [PrismaRolUsuario.CONTRALOR]: Roles.CONTRALOR,
  [PrismaRolUsuario.AUDITOR]: Roles.AUDITOR,
};

export const MAPA_ROL_DOMINIO_A_PRISMA: Record<Roles, PrismaRolUsuario> = {
  [Roles.CONTRALOR_GENERAL]: PrismaRolUsuario.CONTRALOR_GENERAL,
  [Roles.JEFA]: PrismaRolUsuario.JEFA,
  [Roles.CONTRALOR]: PrismaRolUsuario.CONTRALOR,
  [Roles.AUDITOR]: PrismaRolUsuario.AUDITOR,
};

export const MAPA_ESTADO_USUARIO_PRISMA_A_DOMINIO: Record<
  PrismaEstadoUsuario,
  EstadoUsuario
> = {
  [PrismaEstadoUsuario.ACTIVO]: EstadoUsuario.ACTIVO,
  [PrismaEstadoUsuario.INACTIVO]: EstadoUsuario.INACTIVO,
};

export function construirPermisosPorRol(rol: Roles): string[] {
  return [...crearActor(rol).permisos];
}
