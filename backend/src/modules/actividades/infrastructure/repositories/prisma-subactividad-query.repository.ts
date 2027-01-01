import { traducirEstadoPoaADominio } from '@core/utils/estados-poa.traslator';
import { PaginacionMetadata } from '@core/common/dto/response/paginacion-metadata';
import {
  traducirEstadoSubActividadADominio,
  traducirEstadoSubActividadAPrisma,
  traducirTipoSubActividadADominio,
  traducirTipoSubActividadAPrisma,
} from '@core/utils/estados-sub-actividades.traslator';
import { PrismaService } from '@database/prisma.service';
import { ScopeSeguridadPrisma } from '@database/scope-seguridad.prisma';
import { SemaforoService } from '@domain/semaforo/semaforo-service';
import { PaginacionParams } from '@modules/actividades/application/ports/filtros/paginacion-params.filtro.interface';
import { FiltroActividades } from '@modules/actividades/application/ports/filtros/subactividad-get-actividades.filtro.interface';
import { FiltroObtenerPorActividadId } from '@modules/actividades/application/ports/filtros/subactividad-obtener-por-actividad.filtro';
import { FiltroProximasAVencer } from '@modules/actividades/application/ports/filtros/subactividad-proximas-a-vencer.filtro.interface';
import { FiltroSeleccionadas } from '@modules/actividades/application/ports/filtros/subactividad-seleccionadas.filtro';
import { FiltrosSupervision } from '@modules/actividades/application/ports/filtros/subactividad-supervision.filtro.interface';
import { FiltrosDirectorio } from '@modules/actividades/application/ports/filtros/subactividaddirectorio.filtro.interface';
import { SubActividadGetResult } from '@modules/actividades/application/ports/results/subactividad-get.result';
import { SubActividadPoaResult } from '@modules/actividades/application/ports/results/subactividad-para-poa.result';
import { SubActividadProximaVencerResult } from '@modules/actividades/application/ports/results/subactividad-proxima-a-vencer.result';
import { SubActividadSelectResult } from '@modules/actividades/application/ports/results/subactividad-select.result';
import { SubActividadSupervisionResult } from '@modules/actividades/application/ports/results/subactividad-supervision.result';
import { SubActividadesDirectorioResult } from '@modules/actividades/application/ports/results/subactividades-directorio.result';
import { ISubactividadesQueryRepository } from '@modules/actividades/application/ports/subactividades-query.repository.interface';
import type {
  VistaEntregaRaw,
  HistorialVersionRaw,
  VersionDetalleRaw,
  ArchivoVersionRaw,
} from '@modules/actividades/application/ports/subactividades-query.repository.interface';
import { ActividadesSortColumn } from '@modules/actividades/enums/actividades-sort-column.enum';
import { Injectable, NotImplementedException } from '@nestjs/common';
import {
  EstadoArchivoEvidencia,
  EstadoDictamen,
  EstadoSolvencia,
  EstadoSubActividad,
  Prisma,
} from '@prisma/client';

@Injectable()
export class PrismaSubActividadQueryRepository implements ISubactividadesQueryRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scopeSeguridad: ScopeSeguridadPrisma,
  ) {}

  /**
   * Endpoint: GET /api/v1/actividades/proximas-vencer
   */

  /**
   * La implementación de este endpoint debe ser valorada por el equipo
   * Es posible que su utilidad ya sea resuleta por el endpoint:
   * GET /api/v1/actividades/directorio
   *
   * Que ya devuelve las actividades propios con una serie de filtros
   */
  obtenerActividades(
    filtros: FiltroActividades,
  ): Promise<SubActividadGetResult[]> {
    throw new NotImplementedException('Método no Implementado');
  }

  /**
   * Endpoint: GET /api/v1/actividades/proximas-vencer
   */
  async obtenerProximasAVencer(
    filtros: FiltroProximasAVencer,
  ): Promise<SubActividadProximaVencerResult[]> {
    const rawList = await this.prisma.subActividad.findMany({
      where: {
        //1. Actividades que estén no concluidas
        estado_operativo: {
          notIn: [EstadoSubActividad.CONCLUIDA],
        },
        actividad: filtros.ctx
          ? this.scopeSeguridad.whereActividadPermitida(filtros.ctx)
          : { id: { in: [] } },
      },
      orderBy: {
        fecha_termino: 'asc',
      },

      take: filtros.limite,
      select: {
        id: true,
        descripcion_tarea: true,
        fecha_termino: true,
        fecha_inicio: true,
      },
    });

    return rawList.map((raw) => ({
      id: raw.id,
      titulo: raw.descripcion_tarea,
      fecha_vencimiento: raw.fecha_termino,
      fecha_inicio: raw.fecha_termino,
    }));
  }

  /**
   * Endpoint: GET /api/v1/actividades/supervision
   */
  async obtenerSupervision(
    filtros: FiltrosSupervision,
    paginacion: PaginacionParams,
  ): Promise<{
    meta: PaginacionMetadata;
    data: SubActividadSupervisionResult[];
  }> {
    // 1. Obtenermos los valores por defecto seguros
    const {
      pagina,
      limite,
      orden = 'desc',
      sortBy = ActividadesSortColumn.FECHA_TERMINO,
    } = paginacion;
    const skip = (pagina - 1) * limite;

    // 2. Construcción del motor de filtros (Seguimientos y Rechazos)
    const wherePrisma = {
      // Como es supervisión, buscamos aquello que requiere atención
      estado_operativo: {
        in: [EstadoSubActividad.DEVUELTA],
      },

      //row-level Security (RLS) Emulado
      actividad: filtros.ctx
          ? this.scopeSeguridad.whereActividadPermitida(filtros.ctx)
          : { id: { in: [] } },
    };

    // 2. MAPEO SEGURO DE ORDENAMIENTO
    const sortByNormalizado = sortBy ? sortBy.toLowerCase() : 'fecha_termino';
    const direccion = orden.toLowerCase() === 'asc' ? 'asc' : 'desc';

    const orderByPrisma: Prisma.SubActividadOrderByWithRelationInput[] = [];

    switch (sortByNormalizado) {
      case 'identificador':
        orderByPrisma.push({ numero_orden: direccion });
        break;
      case 'titulo':
        orderByPrisma.push({ descripcion_tarea: direccion });
        break;
      case 'fecha_termino':
        // Al ser obligatoria en la BD, Prisma solo acepta el string directo ('asc' | 'desc')
        orderByPrisma.push({ fecha_termino: direccion });
        break;
      case 'fecha_envio':
        // Al ser nullable en la BD, Prisma habilita el objeto SortOrderInput para manejar nulos
        orderByPrisma.push({ fecha_envio: { sort: direccion, nulls: 'last' } });
        break;
      case 'estado_flujo':
        orderByPrisma.push({ estado_operativo: direccion });
        break;
      default:
        orderByPrisma.push({ fecha_termino: direccion });
        break;
    }

    // TIE-BREAKER CRÍTICO: Garantiza que la paginación no duplique ni omita registros
    orderByPrisma.push({ id: 'asc' });

    // 3. Ejecución Transaccional Paralela (Máximo Rendimiento)
    // Dispara el Count y el Select al mismo tiempo en PostgreSQL
    const [totalItems, rawList] = await this.prisma.$transaction([
      this.prisma.subActividad.count({ where: wherePrisma }),
      this.prisma.subActividad.findMany({
        where: wherePrisma,
        skip,
        take: limite,
        orderBy: orderByPrisma,
        select: {
          id: true,
          descripcion_tarea: true,
          tipo: true,
          estado_operativo: true,
          fecha_envio: true,
          fecha_termino: true,
          entregas: {
            where: {
              estado_dictamen: {
                in: [
                  EstadoDictamen.DEVUELTA_CON_OBSERVACIONES,
                  EstadoDictamen.APROBADA,
                ],
              },
            },
            orderBy: { version: 'desc' },
            take: 1,
            select: {
              _count: {
                select: {
                  observaciones: {
                    where: {
                      estado_solvencia: {
                        in: [
                          EstadoSolvencia.NO_SOLVENTADA,
                          EstadoSolvencia.PARCIALMENTE_SOLVENTADA,
                        ],
                      },
                    },
                  },
                },
              },
            },
          },
        },
      }),
    ]);

    // 5. Tranformación DTO
    const data: SubActividadSupervisionResult[] = rawList.map((raw) => ({
      id: raw.id,
      titulo: raw.descripcion_tarea,
      tipo: traducirTipoSubActividadADominio(raw.tipo),
      // Mapeo seguro de Prisma a Dominio
      estado_resolucion: traducirEstadoSubActividadADominio(
        raw.estado_operativo,
      ),
      fecha_envio: raw.fecha_envio!,
      fecha_vencimiento_poa: raw.fecha_termino,
      conteo_observaciones: raw.entregas[0]?._count.observaciones ?? 0,
    }));

    // 6. Construcción de Metadatos
    const totalPages = Math.ceil(totalItems / limite);

    return {
      meta: {
        total_registros: totalItems,
        pagina_actual: pagina,
        total_paginas: totalPages,
        limite: limite,
      },
      data,
    };
  }

  /**
   * Endpoint: GET /api/v1/actividades/directorio
   */
  async obtenerDirectorio(
    filtros: FiltrosDirectorio,
    paginacion: PaginacionParams,
  ): Promise<{
    meta: PaginacionMetadata;
    data: SubActividadesDirectorioResult[];
  }> {
    const {
      pagina,
      limite,
      orden = 'desc',
      sortBy = 'fecha_creacion',
    } = paginacion;
    const skip = (pagina - 1) * limite;

    // 1. MOTOR DE FILTROS DINÁMICOS
    const anioVigente = new Date().getFullYear();

    // Creamos el arreglo fuertemente tipado de antemano
    const andConditions: Prisma.SubActividadWhereInput[] = [
      filtros.ctx
        ? { actividad: this.scopeSeguridad.whereActividadPermitida(filtros.ctx) }
        : { actividad: { id: { in: [] } } },
      // 👇 EL NUEVO ESCUDO: Solo trae las del POA del año en curso
      { actividad: { poa: { anio_fiscal: anioVigente } } },
    ];

    // A. Búsqueda por Texto (search)
    if (filtros.search && filtros.search.trim() !== '') {
      andConditions.push({
        OR: [
          {
            descripcion_tarea: {
              contains: filtros.search,
              mode: 'insensitive',
            },
          },
          { numero_orden: { contains: filtros.search, mode: 'insensitive' } },
          {
            actividad: {
              titulo: { contains: filtros.search, mode: 'insensitive' },
            },
          },
          {
            actividad: {
              folio: { contains: filtros.search, mode: 'insensitive' },
            },
          },
        ],
      });
    }

    // B. Filtro por Tipo de Actividad (¡EL BLOQUE FALTANTE!)
    if (filtros.tipoActividad && filtros.tipoActividad.length > 0) {
      // Asumo que tienes un traductor similar al de estados
      const tiposPrisma = filtros.tipoActividad.map((tipoDominio) =>
        traducirTipoSubActividadAPrisma(tipoDominio),
      );

      andConditions.push({
        tipo: { in: tiposPrisma },
      });
    }

    // C. Múltiples Estados Operativos
    if (filtros.estadoFlujo && filtros.estadoFlujo.length > 0) {
      const estadosPrisma = filtros.estadoFlujo.map((estadoDominio) =>
        traducirEstadoSubActividadAPrisma(estadoDominio),
      );

      andConditions.push({
        estado_operativo: { in: estadosPrisma },
      });
    }

    // D. Rango de Fechas
    if (filtros.fechaInicio || filtros.fechaFin) {
      const rangoFechas: Prisma.DateTimeFilter = {};
      if (filtros.fechaInicio) rangoFechas.gte = filtros.fechaInicio;
      if (filtros.fechaFin) rangoFechas.lte = filtros.fechaFin;

      andConditions.push({
        fecha_termino: rangoFechas,
      });
    }

    // E. Filtro por Centro Universitario
    if (filtros.centroUuid) {
      andConditions.push({
        actividad: { poa: { centro_id: filtros.centroUuid } },
      });
    }

    // Asignamos el arreglo al objeto final de forma 100% segura
    const wherePrisma: Prisma.SubActividadWhereInput = {
      AND: andConditions,
    };

    // El semáforo depende de días hábiles y no es un campo persistido.
    // Se filtra después de recuperar los registros autorizados para conservar
    // una única regla de negocio con la usada por la respuesta.

    // 2. MAPEO SEGURO DE ORDENAMIENTO (SIN STRINGS MÁGICOS)
    const direccion = orden.toLowerCase() === 'asc' ? 'asc' : 'desc';
    const orderByPrisma: Prisma.SubActividadOrderByWithRelationInput[] = [];

    // Tomamos el valor tipado
    const columnaSort =
      (sortBy as ActividadesSortColumn) ?? ActividadesSortColumn.FECHA_TERMINO;

    switch (columnaSort) {
      case ActividadesSortColumn.IDENTIFICADOR:
        orderByPrisma.push({ actividad: { folio: direccion } });
        orderByPrisma.push({ indice_orden: direccion });
        break;

      case ActividadesSortColumn.FECHA_TERMINO:
        orderByPrisma.push({ fecha_termino: direccion });
        break;

      case ActividadesSortColumn.FECHA_ENVIO:
        orderByPrisma.push({
          fecha_envio: {
            sort: direccion,
            nulls: 'last',
          },
        });
        break;

      case ActividadesSortColumn.ESTADO_FLUJO:
        orderByPrisma.push({ estado_operativo: direccion });
        break;

      default:
        orderByPrisma.push({ fecha_termino: direccion });
        break;
    }

    orderByPrisma.push({ id: 'asc' });

    // Definimos los selectores de forma explícita para que Prisma e inferencia trabajen perfecto
    const selectArgs = Prisma.validator<Prisma.SubActividadSelect>()({
      id: true,
      numero_orden: true,
      tipo: true,
      descripcion_tarea: true,
      fecha_termino: true,
      fecha_envio: true,
      estado_operativo: true,
      entregas: {
        where: {
          estado_dictamen: {
            in: [
              EstadoDictamen.DEVUELTA_CON_OBSERVACIONES,
              EstadoDictamen.APROBADA,
            ],
          },
        },
        orderBy: { version: 'desc' },
        take: 1,
        select: {
          _count: {
            select: {
              observaciones: {
                where: {
                  estado_solvencia: {
                    in: [
                      EstadoSolvencia.NO_SOLVENTADA,
                      EstadoSolvencia.PARCIALMENTE_SOLVENTADA,
                    ],
                  },
                },
              },
            },
          },
        },
      },
      actividad: {
        select: {
          porcentaje_global: true,
          poa: {
            select: {
              centro: {
                select: {
                  clave: true,
                  contralor: {
                    select: { usuario: { select: { nombre_completo: true } } },
                  },
                },
              },
            },
          },
          auditores: {
            select: {
              auditor: {
                select: { usuario: { select: { nombre_completo: true } } },
              },
            },
          },
        },
      },
    });

    // 3. EJECUCIÓN PARALELA DE ALTO RENDIMIENTO
    const [totalItems, rawList] = await this.prisma.$transaction([
      this.prisma.subActividad.count({ where: wherePrisma }),
      this.prisma.subActividad.findMany({
        where: wherePrisma,
        // El semáforo se calcula con días hábiles; se pagina después del filtro.
        skip: filtros.semaforo ? undefined : skip,
        take: filtros.semaforo ? undefined : limite,
        orderBy: orderByPrisma,
        select: selectArgs,
      }),
    ]);

    // 4. MAPEO (FLATTENING) AL CONTRATO DEL FRONTEND
    const data: SubActividadesDirectorioResult[] = rawList.map((raw) => {
      const auditoresAsignados = raw.actividad?.auditores
        ?.map((a) => a.auditor?.usuario?.nombre_completo)
        ?.filter((nombre): nombre is string => typeof nombre === 'string');

      const auditorDeApoyo =
        auditoresAsignados && auditoresAsignados.length > 0
          ? auditoresAsignados
          : [];

      return {
        id: raw.id,
        identificador: raw.numero_orden,

        tipo: traducirTipoSubActividadADominio(raw.tipo),

        titulo: raw.descripcion_tarea,
        fecha_termino: raw.fecha_termino,
        fecha_envio: raw.fecha_envio,

        centro_clave: raw.actividad?.poa?.centro?.clave ?? null,
        contralor:
          raw.actividad?.poa?.centro?.contralor?.usuario?.nombre_completo ??
          null,
        participacion_porcentaje: raw.actividad?.porcentaje_global ?? null,

        auditor_apoyo: auditorDeApoyo,
        codigo_estado: traducirEstadoSubActividadADominio(raw.estado_operativo),
        cantidad_observaciones: raw.entregas[0]?._count.observaciones ?? 0,
      };
    });

    const dataFiltrada = filtros.semaforo
      ? data.filter(
        (item) =>
          SemaforoService.calcularSemaforoVencimiento(item.fecha_termino) ===
          filtros.semaforo,
      )
      : data;
    const datosPaginados = filtros.semaforo
      ? dataFiltrada.slice(skip, skip + limite)
      : dataFiltrada;
    const totalRegistros = filtros.semaforo ? dataFiltrada.length : totalItems;

    // 5. CONSTRUCCIÓN DE METADATOS
    const totalPages = Math.ceil(totalRegistros / limite);

    return {
      meta: {
        total_registros: totalRegistros,
        pagina_actual: pagina,
        total_paginas: totalPages,
        limite: limite,
      },
      data: datosPaginados,
    };
  }

  /**
   * Endpoint: GET /api/v1/actividades/{actividadId}/sub-actividades-poa
   */
  async obtenerPorActividadIdParaPoa(
    filtro: FiltroObtenerPorActividadId,
  ): Promise<SubActividadPoaResult[]> {
    const rawList = await this.prisma.subActividad.findMany({
      where: {
        actividad: { id: filtro.actividadId },

        AND: [
          {
            actividad: filtro.ctx
              ? this.scopeSeguridad.whereActividadPermitida(filtro.ctx)
              : { id: { in: [] } },
          },
        ],
      },
      orderBy: {
        numero_orden: 'asc',
      },

      select: {
        id: true,
        numero_orden: true,
        descripcion_tarea: true,
        tipo: true,
        fecha_inicio: true,
        fecha_termino: true,
        semanas_totales: true,
      },
    });

    return rawList.map((sub) => ({
      id: sub.id,
      folio: sub.numero_orden,
      descripcion: sub.descripcion_tarea,
      tipo: traducirTipoSubActividadADominio(sub.tipo),
      fecha_inicio: sub.fecha_inicio,
      fecha_termino: sub.fecha_termino,
      semanas: sub.semanas_totales,
    }));
  }

  /**
   * Endpoint: GET /api/v1/actividades/{actividadId}/sub-actividades-select
   */
  async obtenerPorActividadIdParaPoaSeleccionadas(
    filtro: FiltroSeleccionadas,
  ): Promise<SubActividadSelectResult[]> {
    // 1. Argumentos de Selección
    const selectArgs = Prisma.validator<Prisma.ActividadSelect>()({
      sub_actividades: {
        select: {
          id: true,
          numero_orden: true,
          descripcion_tarea: true,
          tipo: true,
          fecha_inicio: true,
          fecha_termino: true,
          banco_sub_actividad_id: true,
          semanas_totales: true,
        },
        orderBy: { numero_orden: 'asc' },
      },
      banco_actividad: {
        select: {
          sub_actividades_sugeridas: {
            select: { id: true, descripcion: true, tipo_sugerido: true },
          },
        },
      },
    });

    // 2. Encontramos la Actividad Padre
    const actividadPadre = await this.prisma.actividad.findFirst({
      where: {
        id: filtro.actividadId,
        ...(filtro.ctx
          ? this.scopeSeguridad.whereActividadPermitida(filtro.ctx)
          : { id: { in: [] } }),
      },
      select: selectArgs,
    });

    // Fallo rápido si no existe o no hay permisos
    if (!actividadPadre) {
      return [];
    }

    // 3. PROCESAR LAS SELECCIONADAS
    const seleccionadas: SubActividadSelectResult[] =
      actividadPadre.sub_actividades.map((sub) => ({
        id: sub.id,
        folio: sub.numero_orden,
        descripcion: sub.descripcion_tarea,
        tipo: traducirTipoSubActividadADominio(sub.tipo),
        seleccionada: true,
        fecha_inicio: sub.fecha_inicio,
        fecha_termino: sub.fecha_termino,
        semanas: sub.semanas_totales,
      }));

    // 4. MOTOR DE DEDUPLICACIÓN
    const idsDeBancoYaSeleccionados = new Set(
      actividadPadre.sub_actividades
        .map((sub) => sub.banco_sub_actividad_id)
        .filter((id): id is string => typeof id === 'string'),
    );

    // 5. PROCESAR LAS SUGERIDAS (Catálogo)
    const sugeridasList =
      actividadPadre.banco_actividad?.sub_actividades_sugeridas || [];

    const sugeridas: SubActividadSelectResult[] = sugeridasList
      .filter((sugerencia) => !idsDeBancoYaSeleccionados.has(sugerencia.id))
      .map((sugerencia) => ({
        id: sugerencia.id,
        folio: '-',
        descripcion: sugerencia.descripcion,
        tipo: traducirTipoSubActividadADominio(sugerencia.tipo_sugerido),
        seleccionada: false,
      }));

    // 6. MERGE FINAL
    return [...seleccionadas, ...sugeridas];
  }

  // ─── [TASK-04] Vista de Entrega ───────────────────────────────────────────

  async obtenerVistaEntrega(subActividadId: string): Promise<VistaEntregaRaw | null> {
    const raw = await this.prisma.subActividad.findUnique({
      where: { id: subActividadId },
      select: {
        numero_orden: true,
        descripcion_tarea: true,
        tipo: true,
        fecha_inicio: true,
        fecha_termino: true,
        actividad: {
          select: {
            id: true,
            folio: true,
            titulo: true,
            poa: {
              select: {
                estado: true,
                anio_fiscal: true,
                centro: { select: { clave: true } },
              },
            },
          },
        },
        // Evidencias en BORRADOR (buzón)
        evidencias: {
          where: { estado: EstadoArchivoEvidencia.BORRADOR },
          orderBy: { fecha_creacion: 'asc' },
          select: {
            id: true,
            nombre_original: true,
            s3_key: true,
            peso_bytes: true,
          },
        },
        // Todas las entregas (historial), ordenadas DESC para obtener la última
        entregas: {
          orderBy: { version: 'desc' },
          select: {
            id: true,
            version: true,
            estado_dictamen: true,
            comentarios_entrega: true,
            comentario_dictamen: true,
            autorizada_con_pendientes: true,
            fecha_envio: true,
            fecha_dictamen: true,
            dictaminado_por: {
              select: {
                id: true,
                nombre_completo: true,
              },
            },
            evidencias: {
              select: { id: true },
            },
            observaciones: {
              orderBy: { numero_secuencia: 'asc' },
              select: {
                id: true,
                numero_secuencia: true,
                descripcion: true,
                estado_solvencia: true,
                version_origen: true,
                version_solventada: true,
              },
            },
          },
        },
      },
    });

    if (!raw) return null;

    // Última entrega dictaminada (DEVUELTA_CON_OBSERVACIONES o APROBADA)
    const ultimaEntregaDictaminada =
      raw.entregas.find(
        (e) =>
          e.estado_dictamen === EstadoDictamen.DEVUELTA_CON_OBSERVACIONES ||
          e.estado_dictamen === EstadoDictamen.APROBADA,
      ) ?? null;

    const observacionesActivas = ultimaEntregaDictaminada
      ? ultimaEntregaDictaminada.observaciones.filter(
        (o) => o.estado_solvencia !== 'SOLVENTADA',
      )
      : [];

    const observacionesSolventadas = ultimaEntregaDictaminada
      ? ultimaEntregaDictaminada.observaciones.filter(
        (o) => o.estado_solvencia === 'SOLVENTADA',
      )
      : [];

    const ultimaResolucion = ultimaEntregaDictaminada
      ? {
        version: ultimaEntregaDictaminada.version,
        estado_dictamen: ultimaEntregaDictaminada.estado_dictamen,
        comentario_dictamen: ultimaEntregaDictaminada.comentario_dictamen,
        autorizada_con_pendientes:
          ultimaEntregaDictaminada.autorizada_con_pendientes,
        fecha_dictamen: ultimaEntregaDictaminada.fecha_dictamen,
        dictaminado_por: ultimaEntregaDictaminada.dictaminado_por,
      }
      : null;

    // Comentario de la entrega más reciente
    const ultimoComentario = raw.entregas[0]?.comentarios_entrega ?? null;

    // Cierre global del POA = 31/12/{anio_fiscal}
    const poaCierreGlobal = new Date(
      Date.UTC(raw.actividad.poa.anio_fiscal, 11, 31, 23, 59, 59),
    );

    return {
      actividadId: raw.actividad.id,
      actividadFolio: raw.actividad.folio,
      actividadTitulo: raw.actividad.titulo,
      folio: raw.numero_orden,
      titulo: raw.descripcion_tarea,
      tipo: traducirTipoSubActividadADominio(raw.tipo),
      centroClave: raw.actividad.poa.centro.clave,
      fechaInicio: raw.fecha_inicio,
      fechaTermino: raw.fecha_termino,
      poaEstado: traducirEstadoPoaADominio(raw.actividad.poa.estado),
      poaAnioFiscal: raw.actividad.poa.anio_fiscal,
      poaCierreGlobal,
      ultimoComentarioEntrega: ultimoComentario,
      evidenciasBorrador: raw.evidencias,
      observacionesActivas: observacionesActivas.map((o) => ({
        id: o.id,
        numero_secuencia: o.numero_secuencia,
        descripcion: o.descripcion,
        estado_solvencia: o.estado_solvencia,
        version_origen: o.version_origen,
        version_solventada: o.version_solventada,
      })),
      observacionesSolventadas: observacionesSolventadas.map((o) => ({
        id: o.id,
        numero_secuencia: o.numero_secuencia,
        descripcion: o.descripcion,
        estado_solvencia: o.estado_solvencia,
        version_origen: o.version_origen,
        version_solventada: o.version_solventada,
      })),
      ultimaResolucion,
      historialVersiones: raw.entregas.map((e) => ({
        id: e.id,
        version: e.version,
        estado_dictamen: e.estado_dictamen,
        fecha_envio: e.fecha_envio,
        fecha_dictamen: e.fecha_dictamen,
        total_observaciones: e.observaciones.length,
        total_evidencias: e.evidencias.length,
      })),
    };
  }

  // ─── [TASK-06] Historial de Versiones ────────────────────────────────────

  async obtenerHistorialVersiones(subActividadId: string): Promise<HistorialVersionRaw[]> {
    const entregas = await this.prisma.entregaSubActividad.findMany({
      where: { sub_actividad_id: subActividadId },
      orderBy: { version: 'desc' },
      select: {
        id: true,
        version: true,
        estado_dictamen: true,
        autorizada_con_pendientes: true,
        fecha_envio: true,
        fecha_dictamen: true,
      },
    });

    return entregas.map((e) => ({
      id: e.id,
      version: e.version,
      estado_dictamen: e.estado_dictamen,
      autorizada_con_pendientes: e.autorizada_con_pendientes,
      fecha_envio: e.fecha_envio,
      fecha_dictamen: e.fecha_dictamen,
    }));
  }

  async obtenerVersionDetalle(
    subActividadId: string,
    versionId: string,
  ): Promise<VersionDetalleRaw | null> {
    const entrega = await this.prisma.entregaSubActividad.findFirst({
      where: {
        id: versionId,
        sub_actividad_id: subActividadId,
      },
      select: {
        version: true,
        estado_dictamen: true,
        autorizada_con_pendientes: true,
        comentarios_entrega: true,
        comentario_dictamen: true,
        fecha_envio: true,
        fecha_dictamen: true,
        dictaminado_por: {
          select: {
            id: true,
            nombre_completo: true,
          },
        },
        enviado_por: {
          select: {
            id: true,
            nombre_completo: true,
          },
        },
        sub_actividad: {
          select: {
            numero_orden: true,
            descripcion_tarea: true,
            tipo: true,
            actividad: {
              select: {
                folio: true,
                titulo: true,
                poa: {
                  select: {
                    centro: { select: { clave: true } },
                  },
                },
              },
            },
          },
        },
        evidencias: {
          select: {
            id: true,
            nombre_original: true,
            peso_bytes: true,
            tipo_mime: true,
            fecha_creacion: true,
          },
        },
        observaciones: {
          orderBy: { numero_secuencia: 'asc' },
          select: {
            id: true,
            numero_secuencia: true,
            descripcion: true,
            estado_solvencia: true,
            version_origen: true,
            version_solventada: true,
          },
        },
      },
    });

    if (!entrega) return null;

    return {
      actividad_folio: entrega.sub_actividad.actividad.folio,
      actividad_titulo: entrega.sub_actividad.actividad.titulo,
      folio: entrega.sub_actividad.numero_orden,
      titulo: entrega.sub_actividad.descripcion_tarea,
      tipo: traducirTipoSubActividadADominio(entrega.sub_actividad.tipo),
      centroClave: entrega.sub_actividad.actividad.poa.centro.clave,
      version: entrega.version,
      estado_dictamen: entrega.estado_dictamen,
      autorizada_con_pendientes: entrega.autorizada_con_pendientes,
      comentarios_entrega: entrega.comentarios_entrega,
      comentario_dictamen: entrega.comentario_dictamen,
      fecha_envio: entrega.fecha_envio,
      fecha_dictamen: entrega.fecha_dictamen,
      dictaminado_por: entrega.dictaminado_por,
      enviado_por: entrega.enviado_por,
      evidencias: entrega.evidencias,
      observaciones: entrega.observaciones,
    };
  }

  async obtenerArchivoDeVersion(
    subActividadId: string,
    versionId: string,
    archivoId: string,
  ): Promise<ArchivoVersionRaw | null> {
    // [TASK-06] Validación IDOR: el archivo debe pertenecer a la versión,
    // la versión debe pertenecer a la sub-actividad indicada.
    const archivo = await this.prisma.evidencia.findFirst({
      where: {
        id: archivoId,
        entrega_id: versionId,
        sub_actividad_id: subActividadId,
      },
      select: {
        id: true,
        nombre_original: true,
        s3_key: true,
        tipo_mime: true,
      },
    });

    if (!archivo) return null;

    return {
      id: archivo.id,
      nombre_original: archivo.nombre_original,
      s3_key: archivo.s3_key,
      tipo_mime: archivo.tipo_mime,
    };
  }
}
