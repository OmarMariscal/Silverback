import { PrismaService } from '@database/prisma.service';
import { ScopeSeguridadPrisma } from '@database/scope-seguridad.prisma';
import { IActividadesQueryRepository } from '@modules/actividades/application/ports/actividades-query.repository.interface';
import { FiltroActividadFichaTecnica } from '@modules/actividades/application/ports/filtros/actividad-ficha-tecnica.filtro';
import { FiltroActividadResumen } from '@modules/actividades/application/ports/filtros/actividad-resumen.filtro';
import { ActividadContarRezagoHistoricoQuery } from '@modules/actividades/application/ports/queries/actividad-contar-rezago-historico.query';
import { ActividadFichaTecnicaResult } from '@modules/actividades/application/ports/results/actividad-ficha-tecnica.result';
import { ActividadResumenResult } from '@modules/actividades/application/ports/results/actividad-resumen.result';
import { Injectable } from '@nestjs/common';
import { EstadoPoa, EstadoSubActividad } from '@prisma/client';

@Injectable()
export class PrismaActividadQueryRepository implements IActividadesQueryRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scopeSeguridad: ScopeSeguridadPrisma,
  ) {}

  /**
   * Endpoint: GET /api/v1/actividades/{actividadId}/resumen
   */
  async obtenerResumenPorId(
    filtro: FiltroActividadResumen,
  ): Promise<ActividadResumenResult | null> {
    const raw = await this.prisma.actividad.findFirst({
      where: {
        AND: [
          { id: filtro.actividadId },
          filtro.ctx
            ? this.scopeSeguridad.whereActividadPermitida(filtro.ctx)
            : { id: { in: [] } },
        ],
      },
      select: {
        id: true,
        titulo: true,
        justificacion: true,
        objetivo_general: true,
        objetivos_part: true,
        meta_proyecto: true,
        indicadores: true,
      },
    });

    if (!raw) return null;

    return {
      id: raw.id,
      titulo: raw.titulo,
      justificacion: raw.justificacion ?? undefined,
      objetivo_general: raw.objetivo_general ?? undefined,
      objetivos_particulares: raw.objetivos_part ?? undefined,
      meta_del_proyecto: raw.meta_proyecto ?? undefined,
      indicadores: raw.indicadores ?? undefined,
    };
  }

  /**
   * Endpoint: GET /api/v1/actividades/{actividadId}/ficha-tecnica
   */
  async obtenerPorIdFichaTecnica(
    filtro: FiltroActividadFichaTecnica,
  ): Promise<ActividadFichaTecnicaResult | null> {
    const raw = await this.prisma.actividad.findFirst({
      where: {
        AND: [
          { id: filtro.actividadId },
          filtro.ctx
            ? this.scopeSeguridad.whereActividadPermitida(filtro.ctx)
            : { id: { in: [] } },
        ],
      },
      select: {
        id: true,
        titulo: true,
        justificacion: true,
        objetivo_general: true,
        objetivos_part: true,
        meta_proyecto: true,
        indicadores: true,
        auditores: {
          select: {
            auditor: {
              select: {
                id: true,
                usuario: { select: { id: true, nombre_completo: true } },
              },
            },
          },
        },
      },
    });

    if (!raw) return null;

    return {
      id: raw.id,
      titulo: raw.titulo,
      justificacion: raw.justificacion ?? '',
      objetivoGeneral: raw.objetivo_general ?? '',
      objetivosParticulares: raw.objetivos_part ?? '',
      metaDelProyecto: raw.meta_proyecto ?? '',
      indicadores: raw.indicadores ?? '',

      equipoAuditor: raw.auditores.map(({ auditor }) => ({
        id: auditor.id,
        nombre: auditor.usuario.nombre_completo,
      })),
    };
  }

  async contarRezagosHistoricos(
    query: ActividadContarRezagoHistoricoQuery,
  ): Promise<number> {
    const { centroId, anioFiscalActual } = query;

    const totalRezagos = await this.prisma.actividad.count({
      where: {
        poa: {
          centro_id: centroId,
          anio_fiscal: { lt: anioFiscalActual },
          estado: EstadoPoa.AUTORIZADO,
        },

        //Si tiene al menos una sub-actividad NO concluida
        sub_actividades: {
          some: { estado_operativo: { not: EstadoSubActividad.CONCLUIDA } },
        },
      },
    });
    return totalRezagos;
  }

  async obtenerAuditoresParaValidacion(
    auditoresIds: string[],
  ): Promise<{ id: string; centro_id: string | null; usuario_estado: string }[]> {
    if (auditoresIds.length === 0) return [];

    const auditores = await this.prisma.auditor.findMany({
      where: { id: { in: auditoresIds } },
      select: {
        id: true,
        centro_id: true,
        usuario: { select: { estado: true } },
      },
    });

    return auditores.map((a) => ({
      id: a.id,
      centro_id: a.centro_id,
      usuario_estado: a.usuario.estado,
    }));
  }
}
