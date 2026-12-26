import { CentroAuthResumen } from '../interfaces/centro-auth-resumen.interface';
import { UsuarioAuthRecord } from '../interfaces/usuario-auth-record.interface';
import { Roles } from '@domain/roles/roles.enum';
import { Prisma } from '@prisma/client';
import {
  MAPA_ESTADO_USUARIO_PRISMA_A_DOMINIO,
  MAPA_ROL_PRISMA_A_DOMINIO,
} from './auth-enums.util';

export const SELECT_USUARIO_AUTH = {
  id: true,
  nombre_completo: true,
  correo: true,
  password_encriptada: true,
  rol: true,
  estado: true,
  token_version: true,
  intentos_fallidos: true,
  bloqueado_hasta: true,
  fecha_baja: true,
  motivo_baja: true,
  jefa: { select: { id: true } },
  contralor: {
    select: {
      id: true,
      centro: { select: { id: true, clave: true, nombre: true } },
    },
  },
  auditor: {
    select: {
      id: true,
      centro: { select: { id: true, clave: true, nombre: true } },
    },
  },
} satisfies Prisma.UsuarioSelect;

export type UsuarioAuthPrismaRow = Prisma.UsuarioGetPayload<{
  select: typeof SELECT_USUARIO_AUTH;
}>;

export function mapearUsuarioAuthRecord(
  row: UsuarioAuthPrismaRow,
): UsuarioAuthRecord {
  const rol = MAPA_ROL_PRISMA_A_DOMINIO[row.rol];
  let perfilId: string | null = null;
  let centro: CentroAuthResumen | null = null;

  if (rol === Roles.JEFA) {
    perfilId = row.jefa?.id ?? null;
  } else if (rol === Roles.CONTRALOR) {
    perfilId = row.contralor?.id ?? null;
    centro = row.contralor?.centro ?? null;
  } else if (rol === Roles.AUDITOR) {
    perfilId = row.auditor?.id ?? null;
    centro = row.auditor?.centro ?? null;
  }

  return {
    id: row.id,
    nombreCompleto: row.nombre_completo,
    correo: row.correo,
    passwordEncriptada: row.password_encriptada,
    rol,
    estado: MAPA_ESTADO_USUARIO_PRISMA_A_DOMINIO[row.estado],
    tokenVersion: row.token_version,
    intentosFallidos: row.intentos_fallidos,
    bloqueadoHasta: row.bloqueado_hasta,
    fechaBaja: row.fecha_baja,
    motivoBaja: row.motivo_baja,
    perfilId,
    centro,
  };
}
