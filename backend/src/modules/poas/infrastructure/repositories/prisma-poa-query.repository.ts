import { traducirEstadoPoaADominio } from '@core/utils/estados-poa.traslator';
import { PrismaService } from '@database/prisma.service';
import { ScopeSeguridadPrisma } from '@database/scope-seguridad.prisma';
import { FiltrosMiPoa } from '@modules/poas/application/ports/filtros/mi-poa.filter.interface';
import { IPoaQueryRepository } from '@modules/poas/application/ports/poa-query.repository.interface';
import { PoaActualResult } from '@modules/poas/application/ports/results/poa-actual.result';
import { Injectable } from '@nestjs/common';
import { FiltrosSupervisionCentros } from '@modules/poas/application/ports/filtros/supervision-centros.filter';
import { SupervisionCentroResult } from '@modules/poas/application/ports/results/supervision-centro.result';
import { EstadoPoa } from '@prisma/client';

@Injectable()
export class PoaQueryRepository implements IPoaQueryRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scopeSeguridad: ScopeSeguridadPrisma,
  ) {}

  async obtenerMiPoaActual(
    filtros: FiltrosMiPoa,
  ): Promise<PoaActualResult | null> {
    if (!filtros.centroId) {
      return null;
    }

    const anioFiscal = filtros.anioFiscal ?? new Date().getFullYear();

    // 1. Upsert atómico sobre @@unique([centro_id, anio_fiscal]) para garantizar POA BORRADOR idempotente
    const poaData = await this.prisma.poa.upsert({
      where: {
        centro_id_anio_fiscal: {
          centro_id: filtros.centroId,
          anio_fiscal: anioFiscal,
        },
      },
      create: {
        centro_id: filtros.centroId,
        anio_fiscal: anioFiscal,
        estado: EstadoPoa.BORRADOR,
        contralor_id: filtros.contralorPerfilId ?? null,
      },
      update: {},
      select: {
        id: true,
        estado: true,
        anio_fiscal: true,
        mensaje_resolucion: true,
        fecha_devolucion: true,
        actividades: {
          select: {
            id: true,
            folio: true,
            titulo: true,
            porcentaje_global: true,
            es_rezago: true,
            fecha_inicio: true,
            fecha_termino: true,
            auditores: {
              select: {
                auditor: {
                  select: { usuario: { select: { nombre_completo: true } } },
                },
              },
            },
          },
        },
      },
    });

    // 2. CÁLCULO DE FECHAS EN MEMORIA
    let fechaInicioGlobal: Date | null = null;
    let fechaTerminoGlobal: Date | null = null;

    if (poaData.actividades.length > 0) {
      const tiemposInicio = poaData.actividades
        .map((a) => a.fecha_inicio?.getTime())
        .filter((t): t is number => t !== undefined && t !== null);

      const tiemposTermino = poaData.actividades
        .map((a) => a.fecha_termino?.getTime())
        .filter((t): t is number => t !== undefined && t !== null);

      if (tiemposInicio.length > 0) {
        fechaInicioGlobal = new Date(Math.min(...tiemposInicio));
      }

      if (tiemposTermino.length > 0) {
        fechaTerminoGlobal = new Date(Math.max(...tiemposTermino));
      }
    }

    // 3. Construcción del retorno
    return {
      id: poaData.id,
      estado: traducirEstadoPoaADominio(poaData.estado),
      anioFiscal: poaData.anio_fiscal,
      fechaInicio: fechaInicioGlobal,
      fechaTermino: fechaTerminoGlobal,
      mensajeResolucion: poaData.mensaje_resolucion,
      fechaDevolucion: poaData.fecha_devolucion,

      actividadesResumen: poaData.actividades.map((act) => ({
        id: act.id,
        folio: act.folio,
        titulo: act.titulo,
        porcentajeGlobal: act.porcentaje_global ?? null,
        esRezago: act.es_rezago,
        auditoresNombres: act.auditores.map(
          (aud) => aud.auditor.usuario.nombre_completo,
        ),
      })),
    };
  }

  async obtenerSupervisionCentros(
    filtros: FiltrosSupervisionCentros,
  ): Promise<SupervisionCentroResult[]> {
    const { ctx, anioFiscal, historicLimit } = filtros;

    // 1. Centros bajo la jurisdicción de la Jefa vía ScopeSeguridadPrisma
    const centros = await this.prisma.centroUniversitario.findMany({
      where: this.scopeSeguridad.whereCentroPermitido(ctx),
      orderBy: { clave: 'asc' },
      select: {
        id: true,
        clave: true,
        nombre: true,
        contralor: {
          select: {
            id: true,
            usuario: { select: { nombre_completo: true } },
          },
        },
        poas: {
          orderBy: [{ anio_fiscal: 'desc' }, { id: 'asc' }],
          select: {
            id: true,
            anio_fiscal: true,
            estado: true,
            contralor_id: true,
          },
        },
      },
    });

    // 2. POA vigente de cada centro (la del año fiscal pedido, excluyendo BORRADOR).
    const poaVigentePorCentro = new Map<
      string,
      (typeof centros)[number]['poas'][number]
    >();
    for (const centro of centros) {
      const vigente = centro.poas.find(
        (p) => p.anio_fiscal === anioFiscal && p.estado !== EstadoPoa.BORRADOR,
      );
      if (vigente) poaVigentePorCentro.set(centro.id, vigente);
    }

    // 3. Avance de las actividades de las POAs vigentes: UNA sola consulta.
    const idsPoasVigentes = [...poaVigentePorCentro.values()].map((p) => p.id);
    const actividades =
      idsPoasVigentes.length === 0
        ? []
        : await this.prisma.actividad.findMany({
            where: { poa_id: { in: idsPoasVigentes } },
            select: { poa_id: true, porcentaje_global: true },
          });

    const avancePorPoa = new Map<string, number[]>();
    for (const act of actividades) {
      const lista = avancePorPoa.get(act.poa_id) ?? [];
      lista.push(act.porcentaje_global ?? 0);
      avancePorPoa.set(act.poa_id, lista);
    }

    // 4. Ensamblado del resultado con centro.contralor nullable
    return centros.map((centro) => {
      const poa = poaVigentePorCentro.get(centro.id);

      return {
        id: centro.id,
        clave: centro.clave,
        nombre: centro.nombre,
        contralorActual: centro.contralor
          ? { nombreCompleto: centro.contralor.usuario.nombre_completo }
          : null,
        aniosHistoricos: [
          ...new Set(centro.poas.map((p) => p.anio_fiscal)),
        ].slice(0, historicLimit),
        poaAnioActual: poa
          ? {
              id: poa.id,
              anioFiscal: poa.anio_fiscal,
              estado: traducirEstadoPoaADominio(poa.estado),
              porcentajesActividades: avancePorPoa.get(poa.id) ?? [],
            }
          : null,
      };
    });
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
