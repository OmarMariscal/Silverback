import { Inject, Injectable } from '@nestjs/common';
import type { IUnitOfWork } from '@core/interfaces/unit-of-work.interface';
import { UNIT_OF_WORK_TOKEN } from '@core/interfaces/unit-of-work.interface';
import { EstadosActividades } from '@domain/actividad/estados-actividades.enum';
import { RecursoNoEncontradoException } from '@domain/excepciones/recurso-no-encontrado.exception';
import { EstadosPoa } from '@domain/poa/estados-poa.enum';
import { Permisos } from '@domain/roles/permisos.enum';
import { TransactionHandle } from '@domain/shared/transaction.interface';
import { validarPermisoDeDominio } from '@domain/shared/utils/autorizacion.utils';
import { DictamenAutorizacionResponseDto } from '../dto/response/dictamen-autorizacion.response.dto';
import { DictamenDevolucionResponseDto } from '../dto/response/dictamen-devolucion.response.dto';
import { VistaSupervisionResponseDto } from '../dto/response/vista-supervision.response.dto';
import { SubactividadSupervisionResponseMapper } from '../infrastructure/mappers/subactividad-supervision-response.mapper';
import { SubActividadDictaminarAutorizacionCommand } from './ports/commands/subactividad-dictaminar-autorizacion.command';
import { SubActividadDictaminarDevolucionCommand } from './ports/commands/subactividad-dictaminar-devolucion.command';
import { SubActividadVistaSupervisionQuery } from './ports/queries/subactividad-vista-supervision.query';
import type { ISubactividadSupervisionQueryRepository } from './ports/subactividad-supervision-query.repository.interface';
import { SUBACTIVIDADES_SUPERVISION_QUERY_REPOSITORY_TOKEN } from './ports/subactividad-supervision-query.repository.interface';
import type { ISubactividadSupervisionRepository } from './ports/subactividad-supervision.repository.interface';
import { SUBACTIVIDAD_SUPERVISION_REPOSITORY_TOKEN } from './ports/subactividad-supervision.repository.interface';

@Injectable()
export class SubactividadesSupervisionService {
  constructor(
    @Inject(SUBACTIVIDAD_SUPERVISION_REPOSITORY_TOKEN)
    private readonly supervisionRepository: ISubactividadSupervisionRepository,
    @Inject(SUBACTIVIDADES_SUPERVISION_QUERY_REPOSITORY_TOKEN)
    private readonly supervisionQueryRepository: ISubactividadSupervisionQueryRepository,
    @Inject(UNIT_OF_WORK_TOKEN)
    private readonly unitOfWork: IUnitOfWork,
  ) {}

  async getVistaSupervision(
    query: SubActividadVistaSupervisionQuery,
  ): Promise<VistaSupervisionResponseDto> {
    const { usuarioActual, subActividadId } = query;

    validarPermisoDeDominio(
      usuarioActual.actor,
      Permisos.GESTIONAR_SUPERVISION_SUBACTIVIDADES,
      'consultar vista de supervisión de sub-actividad',
    );

    const subActividad =
      await this.supervisionRepository.obtenerPorIdConContexto(subActividadId);

    if (!subActividad) {
      throw new RecursoNoEncontradoException(
        'SubActividad',
        subActividadId,
        usuarioActual.usuario_id,
      );
    }

    subActividad.validarAccesoLecturaEvidencia(
      usuarioActual.actor,
      usuarioActual.usuario_id,
      usuarioActual.centro_id,
    );

    const vistaRaw =
      await this.supervisionQueryRepository.obtenerVistaSupervision(
        subActividadId,
      );

    if (!vistaRaw) {
      throw new RecursoNoEncontradoException(
        'SubActividad',
        subActividadId,
        usuarioActual.usuario_id,
      );
    }

    // Sin bloqueo por cambio de año fiscal para soportar rezagos y cierres de diciembre
    const permiteDictamen =
      vistaRaw.estadoActual === EstadosActividades.EN_REVISION &&
      vistaRaw.poaEstado === EstadosPoa.AUTORIZADA;

    return SubactividadSupervisionResponseMapper.toVistaSupervisionResponse(
      vistaRaw,
      permiteDictamen,
    );
  }

  async devolverSubActividad(
    command: SubActividadDictaminarDevolucionCommand,
  ): Promise<DictamenDevolucionResponseDto> {
    const { usuarioActual, subActividadId, dto } = command;

    return this.unitOfWork.ejecutarTransaccion(
      async (tx: TransactionHandle): Promise<DictamenDevolucionResponseDto> => {
        const contexto =
          await this.supervisionRepository.obtenerContextoDictamen(
            subActividadId,
            tx,
          );

        if (!contexto) {
          throw new RecursoNoEncontradoException(
            'SubActividad',
            subActividadId,
            usuarioActual.usuario_id,
          );
        }

        const observacionesArrastradas = dto.observaciones_arrastradas ?? [];
        const nuevasObservaciones = dto.nuevas_observaciones ?? [];

        const resultado = contexto.subActividad.dictaminarDevolucion(
          usuarioActual.actor,
          usuarioActual.usuario_id,
          {
            entregaIdSolicitada: dto.entrega_id,
            entregaActual: contexto.entregaActual,
            observacionesPrevias: contexto.observacionesPrevias,
            observacionesArrastradas: observacionesArrastradas.map((obs) => ({
              numeroSecuencia: obs.numero_secuencia,
              descripcion: obs.descripcion,
              estadoSolvencia: obs.estado_solvencia,
            })),
            nuevasObservaciones: nuevasObservaciones.map((obs) => ({
              descripcion: obs.descripcion,
              estadoSolvencia: obs.estado_solvencia,
            })),
            comentarioDictamen: dto.comentario_dictamen,
          },
        );

        const guardado = await this.supervisionRepository.guardarDictamen(
          {
            actividadId: contexto.actividadId,
            subActividad: contexto.subActividad,
            entrega: resultado.entrega,
            observacionesSnapshot: resultado.observacionesSnapshot,
            recalcularPorcentajeActividad: false,
          },
          tx,
        );

        const secuenciasArrastradas = new Set(
          observacionesArrastradas.map((obs) => obs.numero_secuencia),
        );

        return SubactividadSupervisionResponseMapper.toDictamenDevolucionResponse(
          {
            subActividadId,
            tipo: contexto.subActividad.getTipo(),
            resultado,
            dictaminadoPor: guardado.dictaminadoPor,
            secuenciasArrastradas,
          },
        );
      },
    );
  }

  async autorizarSubActividad(
    command: SubActividadDictaminarAutorizacionCommand,
  ): Promise<DictamenAutorizacionResponseDto> {
    const { usuarioActual, subActividadId, dto } = command;

    return this.unitOfWork.ejecutarTransaccion(
      async (
        tx: TransactionHandle,
      ): Promise<DictamenAutorizacionResponseDto> => {
        const contexto =
          await this.supervisionRepository.obtenerContextoDictamen(
            subActividadId,
            tx,
          );

        if (!contexto) {
          throw new RecursoNoEncontradoException(
            'SubActividad',
            subActividadId,
            usuarioActual.usuario_id,
          );
        }

        const observacionesArrastradas = dto.observaciones_arrastradas ?? [];
        const nuevasObservaciones = dto.nuevas_observaciones ?? [];

        const resultado = contexto.subActividad.dictaminarAprobacion(
          usuarioActual.actor,
          usuarioActual.usuario_id,
          {
            entregaIdSolicitada: dto.entrega_id,
            entregaActual: contexto.entregaActual,
            observacionesPrevias: contexto.observacionesPrevias,
            observacionesArrastradas: observacionesArrastradas.map((obs) => ({
              numeroSecuencia: obs.numero_secuencia,
              descripcion: obs.descripcion,
              estadoSolvencia: obs.estado_solvencia,
            })),
            nuevasObservaciones: nuevasObservaciones.map((obs) => ({
              descripcion: obs.descripcion,
              estadoSolvencia: obs.estado_solvencia,
            })),
            comentarioDictamen: dto.comentario_dictamen,
            forzarAutorizacionConPendientes:
              dto.forzar_autorizacion_con_pendientes,
          },
        );

        const guardado = await this.supervisionRepository.guardarDictamen(
          {
            actividadId: contexto.actividadId,
            subActividad: contexto.subActividad,
            entrega: resultado.entrega,
            observacionesSnapshot: resultado.observacionesSnapshot,
            recalcularPorcentajeActividad: true,
          },
          tx,
        );

        const secuenciasArrastradas = new Set(
          observacionesArrastradas.map((obs) => obs.numero_secuencia),
        );

        return SubactividadSupervisionResponseMapper.toDictamenAutorizacionResponse(
          {
            subActividadId,
            tipo: contexto.subActividad.getTipo(),
            resultado,
            dictaminadoPor: guardado.dictaminadoPor,
            porcentajeGlobalActividad: guardado.porcentajeGlobalActividad ?? 0,
            secuenciasArrastradas,
          },
        );
      },
    );
  }
}
