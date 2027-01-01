import { Injectable } from '@nestjs/common';
import { EstadoDictamen } from '@prisma/client';
import { PrismaService } from '@database/prisma.service';
import { traducirEstadoPoaADominio } from '@core/utils/estados-poa.traslator';
import {
  traducirEstadoDictamenADominio,
  traducirEstadoSolvenciaADominio,
  traducirEstadoSubActividadADominio,
  traducirTipoSubActividadADominio,
} from '@core/utils/estados-sub-actividades.traslator';
import { VistaSupervisionRaw } from '../../application/ports/results/subactividad-vista-supervision.result';
import { ISubactividadSupervisionQueryRepository } from '../../application/ports/subactividad-supervision-query.repository.interface';

@Injectable()
export class PrismaSubactividadSupervisionQueryRepository implements ISubactividadSupervisionQueryRepository {
  constructor(private readonly prisma: PrismaService) {}

  async obtenerVistaSupervision(
    subActividadId: string,
  ): Promise<VistaSupervisionRaw | null> {
    const raw = await this.prisma.subActividad.findUnique({
      where: { id: subActividadId },
      select: {
        id: true,
        numero_orden: true,
        descripcion_tarea: true,
        tipo: true,
        estado_operativo: true,
        fecha_inicio: true,
        fecha_termino: true,
        semanas_totales: true,
        actividad: {
          select: {
            id: true,
            folio: true,
            titulo: true,
            es_rezago: true,
            poa: {
              select: {
                estado: true,
                anio_fiscal: true,
                centro: {
                  select: {
                    id: true,
                    clave: true,
                    nombre: true,
                    contralor: {
                      select: {
                        usuario: {
                          select: {
                            nombre_completo: true,
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        entregas: {
          orderBy: { version: 'desc' },
          select: {
            id: true,
            version: true,
            estado_dictamen: true,
            fecha_envio: true,
            fecha_dictamen: true,
            comentarios_entrega: true,
            comentario_dictamen: true,
            autorizada_con_pendientes: true,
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
            evidencias: {
              orderBy: { fecha_creacion: 'asc' },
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
            _count: {
              select: {
                observaciones: true,
                evidencias: true,
              },
            },
          },
        },
      },
    });

    if (!raw) {
      return null;
    }

    const entregaMasReciente = raw.entregas[0] ?? null;
    const versionActual = entregaMasReciente ? entregaMasReciente.version : 0;

    const ultimaEntregaDictaminada =
      raw.entregas.find(
        (entrega) =>
          entrega.estado_dictamen ===
            EstadoDictamen.DEVUELTA_CON_OBSERVACIONES ||
          entrega.estado_dictamen === EstadoDictamen.APROBADA,
      ) ?? null;

    const observacionesParaEvaluar = ultimaEntregaDictaminada
      ? ultimaEntregaDictaminada.observaciones.map((obs) => ({
          id: obs.id,
          numero_secuencia: obs.numero_secuencia,
          descripcion: obs.descripcion,
          estado_solvencia: traducirEstadoSolvenciaADominio(
            obs.estado_solvencia,
          ),
          version_origen: obs.version_origen,
          version_solventada: obs.version_solventada,
        }))
      : [];

    const entregaActual = entregaMasReciente
      ? {
          entrega_id: entregaMasReciente.id,
          version: entregaMasReciente.version,
          estado_dictamen: traducirEstadoDictamenADominio(
            entregaMasReciente.estado_dictamen,
          ),
          fecha_envio: entregaMasReciente.fecha_envio,
          fecha_dictamen: entregaMasReciente.fecha_dictamen,
          comentarios_entrega: entregaMasReciente.comentarios_entrega,
          comentario_dictamen: entregaMasReciente.comentario_dictamen,
          autorizada_con_pendientes:
            entregaMasReciente.autorizada_con_pendientes,
          dictaminado_por: entregaMasReciente.dictaminado_por
            ? {
                id: entregaMasReciente.dictaminado_por.id,
                nombre_completo:
                  entregaMasReciente.dictaminado_por.nombre_completo,
              }
            : null,
          enviado_por: entregaMasReciente.enviado_por
            ? {
                id: entregaMasReciente.enviado_por.id,
                nombre_completo: entregaMasReciente.enviado_por.nombre_completo,
              }
            : null,
          evidencias: entregaMasReciente.evidencias.map((ev) => ({
            id: ev.id,
            nombre_original: ev.nombre_original,
            peso_bytes: ev.peso_bytes,
            tipo_mime: ev.tipo_mime,
            fecha_creacion: ev.fecha_creacion,
          })),
        }
      : null;

    const historialVersiones = raw.entregas.map((entrega) => ({
      id: entrega.id,
      version: entrega.version,
      estado_dictamen: traducirEstadoDictamenADominio(entrega.estado_dictamen),
      fecha_envio: entrega.fecha_envio,
      fecha_dictamen: entrega.fecha_dictamen,
      autorizada_con_pendientes: entrega.autorizada_con_pendientes,
      total_observaciones: entrega._count.observaciones,
      total_evidencias: entrega._count.evidencias,
    }));

    return {
      actividadId: raw.actividad.id,
      actividadFolio: raw.actividad.folio,
      actividadTitulo: raw.actividad.titulo,
      folio: raw.numero_orden,
      titulo: raw.descripcion_tarea,
      tipo: traducirTipoSubActividadADominio(raw.tipo),
      estadoActual: traducirEstadoSubActividadADominio(raw.estado_operativo),
      esRezago: raw.actividad.es_rezago,
      centroId: raw.actividad.poa.centro.id,
      centroClave: raw.actividad.poa.centro.clave,
      centroNombre: raw.actividad.poa.centro.nombre,
      contralorNombre:
        raw.actividad.poa.centro.contralor?.usuario.nombre_completo ?? null,
      fechaInicio: raw.fecha_inicio,
      fechaTermino: raw.fecha_termino,
      duracionEstimadaSemanas: raw.semanas_totales,
      poaEstado: traducirEstadoPoaADominio(raw.actividad.poa.estado),
      poaAnioFiscal: raw.actividad.poa.anio_fiscal,
      versionActual,
      entregaActual,
      observacionesParaEvaluar,
      historialVersiones,
    };
  }
}
