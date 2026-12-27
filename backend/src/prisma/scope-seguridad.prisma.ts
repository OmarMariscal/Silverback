import { ContextoSeguridadUsuario } from '@core/interfaces/contexto-seguridad-usuario.interface';
import { Roles } from '@domain/roles/roles.enum';
import { Injectable } from '@nestjs/common';
import { Prisma, RolUsuario } from '@prisma/client';
import { PrismaService } from './prisma.service';

const SIN_RESULTADOS: { id: { in: string[] } } = { id: { in: [] } };

@Injectable()
export class ScopeSeguridadPrisma {
  constructor(private readonly prisma: PrismaService) {}

  whereCentroPermitido(
    ctx: ContextoSeguridadUsuario,
  ): Prisma.CentroUniversitarioWhereInput {
    switch (ctx.rol) {
      case Roles.CONTRALOR_GENERAL:
        return {};
      case Roles.JEFA:
        return { jefa: { usuario_id: ctx.usuarioId } };
      case Roles.CONTRALOR:
      case Roles.AUDITOR:
        return ctx.centroId ? { id: ctx.centroId } : SIN_RESULTADOS;
      default:
        return SIN_RESULTADOS;
    }
  }

  wherePoaPermitido(ctx: ContextoSeguridadUsuario): Prisma.PoaWhereInput {
    switch (ctx.rol) {
      case Roles.CONTRALOR_GENERAL:
        return {};
      case Roles.JEFA:
        return { centro: { jefa: { usuario_id: ctx.usuarioId } } };
      case Roles.CONTRALOR:
        return ctx.centroId ? { centro_id: ctx.centroId } : SIN_RESULTADOS;
      case Roles.AUDITOR:
        return ctx.centroId
          ? {
              centro_id: ctx.centroId,
              actividades: {
                some: {
                  auditores: {
                    some: { auditor: { usuario_id: ctx.usuarioId } },
                  },
                },
              },
            }
          : SIN_RESULTADOS;
      default:
        return SIN_RESULTADOS;
    }
  }

  whereActividadPermitida(
    ctx: ContextoSeguridadUsuario,
  ): Prisma.ActividadWhereInput {
    switch (ctx.rol) {
      case Roles.CONTRALOR_GENERAL:
        return {};
      case Roles.JEFA:
        return { poa: { centro: { jefa: { usuario_id: ctx.usuarioId } } } };
      case Roles.CONTRALOR:
        return ctx.centroId
          ? { poa: { centro_id: ctx.centroId } }
          : SIN_RESULTADOS;
      case Roles.AUDITOR:
        return ctx.centroId
          ? {
              poa: { centro_id: ctx.centroId },
              auditores: {
                some: { auditor: { usuario_id: ctx.usuarioId } },
              },
            }
          : SIN_RESULTADOS;
      default:
        return SIN_RESULTADOS;
    }
  }

  /**
   * Obtiene los IDs de usuarios CONTRALOR/AUDITOR sin centro asignado cuyo
   * último HistorialAsignacionCentro pertenece a un centro bajo la Jefatura indicada.
   */
  async obtenerIdsPersonalSinCentroPorUltimoHistorial(
    jefaUsuarioId: string,
  ): Promise<string[]> {
    const filas = await this.prisma.$queryRaw<Array<{ usuario_id: string }>>(
      Prisma.sql`
        SELECT sub.usuario_id
        FROM (
          SELECT DISTINCT ON (h.usuario_id)
            h.usuario_id,
            c.jefa_id
          FROM "HistorialAsignacionCentro" h
          INNER JOIN "CentroUniversitario" c ON c.id = h.centro_id
          ORDER BY h.usuario_id, h.fecha_fin DESC NULLS FIRST, h.fecha_inicio DESC, h.id DESC
        ) sub
        INNER JOIN "Jefa" j ON j.id = sub.jefa_id
        INNER JOIN "Usuario" u ON u.id = sub.usuario_id
        LEFT JOIN "Contralor" ct ON ct.usuario_id = u.id
        LEFT JOIN "Auditor" au ON au.usuario_id = u.id
        WHERE j.usuario_id = ${jefaUsuarioId}
          AND (
            (u.rol = 'CONTRALOR' AND ct.id IS NOT NULL AND ct.centro_id IS NULL)
            OR (u.rol = 'AUDITOR' AND au.id IS NOT NULL AND au.centro_id IS NULL)
          )
      `,
    );

    return filas.map((fila) => fila.usuario_id);
  }

  /**
   * Constructor puro del filtro Prisma para personal bajo jurisdicción de una Jefa.
   * Restringe la rama de `invitacion_origen` exclusivamente a usuarios sin historial
   * para evitar fugas Multi-Jefa tras un cambio de Jefatura.
   */
  construirWherePersonalDeJefa(
    jefaUsuarioId: string,
    idsUltimoHistorial: readonly string[],
  ): Prisma.UsuarioWhereInput {
    return {
      rol: { in: [RolUsuario.CONTRALOR, RolUsuario.AUDITOR] },
      OR: [
        // (a) Personal actualmente asignado a un centro bajo esta Jefatura
        { contralor: { centro: { jefa: { usuario_id: jefaUsuarioId } } } },
        { auditor: { centro: { jefa: { usuario_id: jefaUsuarioId } } } },
        // (b) Personal sin centro / inhabilitado
        {
          AND: [
            {
              OR: [
                { contralor: { centro_id: null } },
                { auditor: { centro_id: null } },
              ],
            },
            {
              OR: [
                ...(idsUltimoHistorial.length > 0
                  ? [{ id: { in: [...idsUltimoHistorial] } }]
                  : []),
                {
                  AND: [
                    { historial_centros: { none: {} } },
                    {
                      invitacion_origen: {
                        invitado_por_usuario_id: jefaUsuarioId,
                      },
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };
  }

  async wherePersonalDeJefa(
    jefaUsuarioId: string,
  ): Promise<Prisma.UsuarioWhereInput> {
    const idsUltimoHistorial =
      await this.obtenerIdsPersonalSinCentroPorUltimoHistorial(jefaUsuarioId);

    return this.construirWherePersonalDeJefa(jefaUsuarioId, idsUltimoHistorial);
  }
}
