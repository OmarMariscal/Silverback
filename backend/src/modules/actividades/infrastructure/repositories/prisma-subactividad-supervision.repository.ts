import { Injectable } from '@nestjs/common';
import { EstadoDictamen, Prisma } from '@prisma/client';
import { PrismaService } from '@database/prisma.service';
import { EntregaSubActividadEntity } from '@domain/actividad/entrega-subactividad.entity';
import { EstadosActividades } from '@domain/actividad/estados-actividades.enum';
import { ObservacionEntity } from '@domain/actividad/observacion.entity';
import { SubactividadEntity } from '@domain/actividad/subactividad.entity';
import { CodigoDeViolacion } from '@domain/codigos/codigo-violado.enum';
import { RecursoNoEncontradoException } from '@domain/excepciones/recurso-no-encontrado.exception';
import { ReglaNegocioException } from '@domain/excepciones/regla-negocio.exception';
import { TransactionHandle } from '@domain/shared/transaction.interface';
import {
  traducirEstadoDictamenADominio,
  traducirEstadoDictamenAPrisma,
  traducirEstadoSolvenciaADominio,
  traducirEstadoSolvenciaAPrisma,
  traducirEstadoSubActividadAPrisma,
} from '@core/utils/estados-sub-actividades.traslator';
import { ContextoDictamenSubactividadResult } from '../../application/ports/results/subactividad-contexto-dictamen.result';
import { DictamenGuardadoResult } from '../../application/ports/results/subactividad-dictamen-guardado.result';
import {
  GuardarDictamenSupervisionParams,
  ISubactividadSupervisionRepository,
} from '../../application/ports/subactividad-supervision.repository.interface';
import { ActividadMapper } from '../mappers/actividad.mapper';
import { SubActividadMapper } from '../mappers/subactividad.mapper';
import { ActividadFullInclude } from '../types/actividad-full-include';
import { SubActividadEjecucionInclude } from '../types/subactividad-ejecucion-include';

@Injectable()
export class PrismaSubactividadSupervisionRepository implements ISubactividadSupervisionRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly subActividadMapper: SubActividadMapper,
    private readonly actividadMapper: ActividadMapper,
  ) {}

  async obtenerPorIdConContexto(
    subActividadId: string,
    tx?: TransactionHandle,
  ): Promise<SubactividadEntity | null> {
    const client = (tx as Prisma.TransactionClient | undefined) ?? this.prisma;

    const raw = await client.subActividad.findUnique({
      where: { id: subActividadId },
      include: SubActividadEjecucionInclude,
    });

    if (!raw) {
      return null;
    }

    return this.subActividadMapper.toDomain(raw);
  }

  async obtenerContextoDictamen(
    subActividadId: string,
    tx?: TransactionHandle,
  ): Promise<ContextoDictamenSubactividadResult | null> {
    const client = (tx as Prisma.TransactionClient | undefined) ?? this.prisma;

    const rawSubActividad = await client.subActividad.findUnique({
      where: { id: subActividadId },
      include: SubActividadEjecucionInclude,
    });

    if (!rawSubActividad) {
      return null;
    }

    const subActividad = this.subActividadMapper.toDomain(rawSubActividad);

    const [rawEntregaActual, rawUltimaDictaminada] = await Promise.all([
      client.entregaSubActividad.findFirst({
        where: { sub_actividad_id: subActividadId },
        orderBy: { version: 'desc' },
      }),
      client.entregaSubActividad.findFirst({
        where: {
          sub_actividad_id: subActividadId,
          estado_dictamen: {
            in: [
              EstadoDictamen.DEVUELTA_CON_OBSERVACIONES,
              EstadoDictamen.APROBADA,
            ],
          },
        },
        orderBy: { version: 'desc' },
        include: {
          observaciones: {
            orderBy: { numero_secuencia: 'asc' },
          },
        },
      }),
    ]);

    const entregaActual = rawEntregaActual
      ? new EntregaSubActividadEntity(
          rawEntregaActual.id,
          rawEntregaActual.sub_actividad_id,
          rawEntregaActual.version,
          traducirEstadoDictamenADominio(rawEntregaActual.estado_dictamen),
          rawEntregaActual.comentarios_entrega,
          rawEntregaActual.fecha_envio,
          rawEntregaActual.fecha_dictamen,
          rawEntregaActual.comentario_dictamen,
          rawEntregaActual.autorizada_con_pendientes,
          rawEntregaActual.dictaminado_por_usuario_id,
        )
      : null;

    const observacionesPrevias = rawUltimaDictaminada
      ? rawUltimaDictaminada.observaciones.map(
          (obs) =>
            new ObservacionEntity(
              obs.id,
              obs.entrega_id,
              obs.numero_secuencia,
              obs.descripcion,
              traducirEstadoSolvenciaADominio(obs.estado_solvencia),
              obs.version_origen,
              obs.version_solventada,
            ),
        )
      : [];

    return {
      actividadId: rawSubActividad.actividad_id,
      subActividad,
      entregaActual,
      observacionesPrevias,
    };
  }

  async guardarDictamen(
    params: GuardarDictamenSupervisionParams,
    tx?: TransactionHandle,
  ): Promise<DictamenGuardadoResult> {
    const ejecutarOperacionesAtomicas = async (
      clientePrisma: Prisma.TransactionClient,
    ): Promise<DictamenGuardadoResult> => {
      const {
        actividadId,
        subActividad,
        entrega,
        observacionesSnapshot,
        recalcularPorcentajeActividad,
      } = params;

      const dictaminadoPorId = entrega.getDictaminadoPorUsuarioId();
      if (!dictaminadoPorId) {
        throw new ReglaNegocioException(
          'El dictamen requiere un identificador de usuario dictaminador válido.',
          CodigoDeViolacion.DATOS_INSUFICIENTES,
        );
      }

      // 1. Bloqueo optimista en BD: solo actualiza si la entrega sigue EN_REVISION
      const resultadoEntrega =
        await clientePrisma.entregaSubActividad.updateMany({
          where: {
            id: entrega.getId(),
            sub_actividad_id: subActividad.getId(),
            estado_dictamen: EstadoDictamen.EN_REVISION,
          },
          data: {
            estado_dictamen: traducirEstadoDictamenAPrisma(
              entrega.getEstadoDictamen(),
            ),
            comentario_dictamen: entrega.getComentarioDictamen(),
            autorizada_con_pendientes: entrega.getAutorizadaConPendientes(),
            dictaminado_por_usuario_id: dictaminadoPorId,
            fecha_dictamen: entrega.getFechaDictamen() ?? new Date(),
          },
        });

      if (resultadoEntrega.count !== 1) {
        throw new ReglaNegocioException(
          'La entrega especificada ya fue dictaminada o no corresponde a la versión activa en revisión.',
          CodigoDeViolacion.CONFLICTO_CONCURRENCIA,
        );
      }

      // 2. Snapshot inmutable de observaciones para la entrega actual (sin mutar versiones previas)
      if (observacionesSnapshot.length > 0) {
        await clientePrisma.observacion.createMany({
          data: observacionesSnapshot.map((obs) => ({
            id: obs.getId(),
            entrega_id: obs.getEntregaId(),
            numero_secuencia: obs.getNumeroSecuencia(),
            descripcion: obs.getDescripcion(),
            estado_solvencia: traducirEstadoSolvenciaAPrisma(
              obs.getEstadoSolvencia(),
            ),
            version_origen: obs.getVersionOrigen(),
            version_solventada: obs.getVersionSolventada(),
          })),
        });
      }

      // 3. Actualizar estado operativo de SubActividad (sin escribir mensaje_observacion deprecado)
      await clientePrisma.subActividad.update({
        where: { id: subActividad.getId() },
        data: {
          estado_operativo: traducirEstadoSubActividadAPrisma(
            subActividad.getEstado(),
          ),
        },
      });

      // 4. Recálculo atómico de Actividad.porcentaje_global al concluir
      let porcentajeGlobalActividad: number | undefined;
      if (
        recalcularPorcentajeActividad &&
        subActividad.getEstado() === EstadosActividades.CONCLUIDA
      ) {
        const actividadRaw = await clientePrisma.actividad.findUnique({
          where: { id: actividadId },
          include: ActividadFullInclude,
        });

        if (!actividadRaw) {
          throw new RecursoNoEncontradoException(
            'Actividad',
            actividadId,
            dictaminadoPorId,
          );
        }

        const actividadEntity = this.actividadMapper.toDomain(actividadRaw);
        porcentajeGlobalActividad = actividadEntity.calcularPorcentajeAvance();

        await clientePrisma.actividad.update({
          where: { id: actividadId },
          data: { porcentaje_global: porcentajeGlobalActividad },
        });
      }

      // 5. Obtener datos del dictaminador para trazabilidad en respuesta
      const usuarioDictaminador = await clientePrisma.usuario.findUnique({
        where: { id: dictaminadoPorId },
        select: {
          id: true,
          nombre_completo: true,
        },
      });

      if (!usuarioDictaminador) {
        throw new RecursoNoEncontradoException(
          'Usuario',
          dictaminadoPorId,
          dictaminadoPorId,
        );
      }

      return {
        dictaminadoPor: {
          id: usuarioDictaminador.id,
          nombre_completo: usuarioDictaminador.nombre_completo,
        },
        porcentajeGlobalActividad,
      };
    };

    if (tx) {
      return ejecutarOperacionesAtomicas(tx as Prisma.TransactionClient);
    }

    return this.prisma.$transaction((internalTx) =>
      ejecutarOperacionesAtomicas(internalTx),
    );
  }
}
