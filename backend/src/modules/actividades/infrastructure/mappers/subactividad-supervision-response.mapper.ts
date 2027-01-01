import { EstadosActividades } from '@domain/actividad/estados-actividades.enum';
import { EstadosDictamen } from '@domain/actividad/estados-dictamen.enum';
import { EstadosSolvencia } from '@domain/actividad/estados-solvencia.enum';
import { DictaminarEntregaResult } from '@domain/actividad/interfaces/dictamen-result.interface';
import { ObservacionEntity } from '@domain/actividad/observacion.entity';
import { TipoSubActividad } from '@domain/actividad/tipos-de-actividades.enum';
import { EstadosSemaforo } from '@domain/semaforo/estados-semaforo-enum';
import { SemaforoService } from '@domain/semaforo/semaforo-service';
import {
  DictaminadorResumenRaw,
  VistaSupervisionRaw,
} from '@modules/actividades/application/ports/results/subactividad-vista-supervision.result';
import { DictamenAutorizacionResponseDto } from '@modules/actividades/dto/response/dictamen-autorizacion.response.dto';
import { DictamenDevolucionResponseDto } from '@modules/actividades/dto/response/dictamen-devolucion.response.dto';
import {
  ObservacionSupervisionDto,
  ResumenObservacionesDto,
  VistaSupervisionResponseDto,
} from '@modules/actividades/dto/response/vista-supervision.response.dto';

export class SubactividadSupervisionResponseMapper {
  private static calcularPesoMb(pesoBytes: number): number {
    return Math.round((pesoBytes / (1024 * 1024)) * 100) / 100;
  }

  private static formatearPesoArchivo(pesoBytes: number): string {
    if (pesoBytes >= 1024 * 1024) {
      return `${this.calcularPesoMb(pesoBytes)} MB`;
    }
    if (pesoBytes >= 1024) {
      return `${Math.round(pesoBytes / 1024)} KB`;
    }
    return `${pesoBytes} B`;
  }

  private static mapearEtiquetaSemaforo(semaforo: EstadosSemaforo): string {
    switch (semaforo) {
      case EstadosSemaforo.A_TIEMPO:
        return 'A Tiempo';
      case EstadosSemaforo.PRECAUCION:
        return 'Próximo a Vencer';
      case EstadosSemaforo.CRITICO:
        return 'Vencido';
    }
  }

  private static mapearEstadoOperativoDesdeDictamen(
    estadoDictamen: EstadosDictamen,
  ): EstadosActividades {
    switch (estadoDictamen) {
      case EstadosDictamen.EN_REVISION:
        return EstadosActividades.EN_REVISION;
      case EstadosDictamen.DEVUELTA_CON_OBSERVACIONES:
        return EstadosActividades.DEVUELTA;
      case EstadosDictamen.APROBADA:
        return EstadosActividades.CONCLUIDA;
    }
  }

  private static mapearEtiquetaHistorial(
    estadoDictamen: EstadosDictamen,
    tipo: TipoSubActividad,
    version: number,
    autorizadaConPendientes: boolean,
  ): string {
    switch (estadoDictamen) {
      case EstadosDictamen.EN_REVISION:
        return version > 1
          ? `Enviado a Revisión (V${version})`
          : 'Enviado a Revisión';
      case EstadosDictamen.DEVUELTA_CON_OBSERVACIONES:
        return tipo === TipoSubActividad.REVISION
          ? `Devuelto con Recomendaciones (V${version})`
          : `Devuelto con Observaciones (V${version})`;
      case EstadosDictamen.APROBADA:
        return autorizadaConPendientes
          ? `Aprobado con Salvedades (V${version})`
          : `Aprobado (V${version})`;
    }
  }

  private static construirCorrelativo(
    tipo: TipoSubActividad,
    numeroSecuencia: number,
  ): string {
    const prefijo =
      tipo === TipoSubActividad.REVISION ? 'Recomendación' : 'Observación';
    return `${prefijo} #${numeroSecuencia}`;
  }

  private static calcularResumenObservaciones(
    observaciones: { estado_solvencia: EstadosSolvencia }[],
  ): ResumenObservacionesDto {
    let solventadas = 0;
    let parcialmenteSolventadas = 0;
    let noSolventadas = 0;

    for (const obs of observaciones) {
      if (obs.estado_solvencia === EstadosSolvencia.SOLVENTADA) {
        solventadas += 1;
      } else if (
        obs.estado_solvencia === EstadosSolvencia.PARCIALMENTE_SOLVENTADA
      ) {
        parcialmenteSolventadas += 1;
      } else {
        noSolventadas += 1;
      }
    }

    return {
      total: observaciones.length,
      solventadas,
      parcialmente_solventadas: parcialmenteSolventadas,
      no_solventadas: noSolventadas,
    };
  }

  private static mapearObservacionesSnapshot(
    observaciones: ObservacionEntity[],
    tipo: TipoSubActividad,
    secuenciasArrastradas: ReadonlySet<number>,
  ): ObservacionSupervisionDto[] {
    return observaciones.map((obs) => ({
      id: obs.getId(),
      numero_secuencia: obs.getNumeroSecuencia(),
      correlativo: this.construirCorrelativo(tipo, obs.getNumeroSecuencia()),
      descripcion: obs.getDescripcion(),
      estado_solvencia: obs.getEstadoSolvencia(),
      version_origen: obs.getVersionOrigen(),
      version_solventada: obs.getVersionSolventada(),
      es_arrastrada: secuenciasArrastradas.has(obs.getNumeroSecuencia()),
    }));
  }

  static toVistaSupervisionResponse(
    raw: VistaSupervisionRaw,
    permiteDictamen: boolean,
  ): VistaSupervisionResponseDto {
    const semaforo = SemaforoService.calcularSemaforoVencimiento(
      raw.fechaTermino,
    );
    const cierreGlobalPoa = new Date(
      Date.UTC(raw.poaAnioFiscal, 11, 31, 23, 59, 59),
    ).toISOString();

    const observacionesParaEvaluar: ObservacionSupervisionDto[] =
      raw.observacionesParaEvaluar.map((obs) => ({
        id: obs.id,
        numero_secuencia: obs.numero_secuencia,
        correlativo: this.construirCorrelativo(raw.tipo, obs.numero_secuencia),
        descripcion: obs.descripcion,
        estado_solvencia: obs.estado_solvencia,
        version_origen: obs.version_origen,
        version_solventada: obs.version_solventada,
        es_arrastrada: true,
      }));

    const siguienteNumeroSecuencia =
      observacionesParaEvaluar.length > 0
        ? Math.max(...observacionesParaEvaluar.map((o) => o.numero_secuencia)) +
          1
        : 1;

    const resumenObservaciones = this.calcularResumenObservaciones(
      observacionesParaEvaluar,
    );

    const entregaActual = raw.entregaActual
      ? {
          entrega_id: raw.entregaActual.entrega_id,
          version: raw.entregaActual.version,
          estado_dictamen: raw.entregaActual.estado_dictamen,
          fecha_envio: raw.entregaActual.fecha_envio.toISOString(),
          fecha_dictamen: raw.entregaActual.fecha_dictamen
            ? raw.entregaActual.fecha_dictamen.toISOString()
            : null,
          comentarios_entrega: raw.entregaActual.comentarios_entrega,
          comentario_dictamen: raw.entregaActual.comentario_dictamen,
          autorizada_con_pendientes:
            raw.entregaActual.autorizada_con_pendientes,
          dictaminado_por: raw.entregaActual.dictaminado_por,
          enviado_por: raw.entregaActual.enviado_por,
          evidencias: raw.entregaActual.evidencias.map((ev) => ({
            id: ev.id,
            nombre_original: ev.nombre_original,
            peso_bytes: ev.peso_bytes,
            peso_mb: this.calcularPesoMb(ev.peso_bytes),
            peso_formateado: this.formatearPesoArchivo(ev.peso_bytes),
            tipo_mime: ev.tipo_mime,
            permite_previsualizacion:
              ev.tipo_mime.trim().toLowerCase() === 'application/pdf',
            fecha_subida: ev.fecha_creacion.toISOString(),
          })),
        }
      : null;

    const historialVersiones = raw.historialVersiones.map((v) => ({
      id: v.id,
      version: v.version,
      estado_operativo: this.mapearEstadoOperativoDesdeDictamen(
        v.estado_dictamen,
      ),
      estado_dictamen: v.estado_dictamen,
      etiqueta: this.mapearEtiquetaHistorial(
        v.estado_dictamen,
        raw.tipo,
        v.version,
        v.autorizada_con_pendientes,
      ),
      fecha: (v.fecha_dictamen ?? v.fecha_envio).toISOString(),
      es_version_actual: v.version === raw.versionActual,
      tiene_observaciones: v.total_observaciones > 0,
      tiene_archivos_subidos: v.total_evidencias > 0,
      autorizada_con_pendientes: v.autorizada_con_pendientes,
    }));

    return {
      meta_cabecera: {
        actividad_id: raw.actividadId,
        actividad_folio: raw.actividadFolio,
        actividad_titulo: raw.actividadTitulo,
        folio: raw.folio,
        titulo: raw.titulo,
        tipo: raw.tipo,
        centro_clave: raw.centroClave,
        version_actual: raw.versionActual,
        estado_actual: raw.estadoActual,
        semaforo,
        etiqueta_semaforo: this.mapearEtiquetaSemaforo(semaforo),
        permite_dictamen: permiteDictamen,
        es_rezago: raw.esRezago,
      },
      informacion_plantel: {
        centro_id: raw.centroId,
        centro_clave: raw.centroClave,
        centro_nombre: raw.centroNombre,
        contralor_nombre: raw.contralorNombre,
        periodo_ejecucion: {
          inicio: raw.fechaInicio.toISOString(),
          fin: raw.fechaTermino.toISOString(),
        },
        duracion_estimada_semanas:
          raw.duracionEstimadaSemanas > 0 ? raw.duracionEstimadaSemanas : 1,
        cierre_global_poa: cierreGlobalPoa,
      },
      entrega_actual: entregaActual,
      observaciones_para_evaluar: observacionesParaEvaluar,
      siguiente_numero_secuencia: siguienteNumeroSecuencia,
      resumen_observaciones: resumenObservaciones,
      historial_versiones: historialVersiones,
    };
  }

  static toDictamenDevolucionResponse(params: {
    subActividadId: string;
    tipo: TipoSubActividad;
    resultado: DictaminarEntregaResult;
    dictaminadoPor: DictaminadorResumenRaw;
    secuenciasArrastradas: ReadonlySet<number>;
  }): DictamenDevolucionResponseDto {
    const {
      subActividadId,
      tipo,
      resultado,
      dictaminadoPor,
      secuenciasArrastradas,
    } = params;
    const { entrega, resumenObservaciones } = resultado;
    const abiertas =
      resumenObservaciones.noSolventadas +
      resumenObservaciones.parcialmenteSolventadas;
    const esRevision = tipo === TipoSubActividad.REVISION;
    const sustantivo =
      abiertas === 1
        ? esRevision
          ? 'recomendación abierta'
          : 'observación abierta'
        : esRevision
          ? 'recomendaciones abiertas'
          : 'observaciones abiertas';

    return {
      sub_actividad_id: subActividadId,
      entrega_id: entrega.getId(),
      version: entrega.getVersion(),
      tipo,
      estado_anterior: resultado.estadoAnterior,
      estado_nuevo: resultado.estadoNuevo,
      estado_dictamen: entrega.getEstadoDictamen(),
      comentario_dictamen: entrega.getComentarioDictamen(),
      fecha_dictamen: (entrega.getFechaDictamen() ?? new Date()).toISOString(),
      dictaminado_por: dictaminadoPor,
      resumen_observaciones: {
        total: resumenObservaciones.total,
        solventadas: resumenObservaciones.solventadas,
        parcialmente_solventadas: resumenObservaciones.parcialmenteSolventadas,
        no_solventadas: resumenObservaciones.noSolventadas,
      },
      observaciones: this.mapearObservacionesSnapshot(
        resultado.observacionesSnapshot,
        tipo,
        secuenciasArrastradas,
      ),
      mensaje: `La subactividad ha sido devuelta al Contralor con ${abiertas} ${sustantivo}.`,
    };
  }

  static toDictamenAutorizacionResponse(params: {
    subActividadId: string;
    tipo: TipoSubActividad;
    resultado: DictaminarEntregaResult;
    dictaminadoPor: DictaminadorResumenRaw;
    porcentajeGlobalActividad: number;
    secuenciasArrastradas: ReadonlySet<number>;
  }): DictamenAutorizacionResponseDto {
    const {
      subActividadId,
      tipo,
      resultado,
      dictaminadoPor,
      porcentajeGlobalActividad,
      secuenciasArrastradas,
    } = params;
    const { entrega, resumenObservaciones, autorizadaConPendientes } =
      resultado;
    const abiertas =
      resumenObservaciones.noSolventadas +
      resumenObservaciones.parcialmenteSolventadas;
    const esRevision = tipo === TipoSubActividad.REVISION;
    const sustantivo =
      abiertas === 1
        ? esRevision
          ? 'recomendación abierta'
          : 'observación abierta'
        : esRevision
          ? 'recomendaciones abiertas'
          : 'observaciones abiertas';

    const mensaje = autorizadaConPendientes
      ? `La subactividad ha sido autorizada y concluida con salvedades (${abiertas} ${sustantivo}).`
      : 'La subactividad ha sido autorizada y concluida exitosamente.';

    return {
      sub_actividad_id: subActividadId,
      entrega_id: entrega.getId(),
      version: entrega.getVersion(),
      tipo,
      estado_anterior: resultado.estadoAnterior,
      estado_nuevo: resultado.estadoNuevo,
      estado_dictamen: entrega.getEstadoDictamen(),
      autorizada_con_pendientes: autorizadaConPendientes,
      comentario_dictamen: entrega.getComentarioDictamen(),
      fecha_dictamen: (entrega.getFechaDictamen() ?? new Date()).toISOString(),
      dictaminado_por: dictaminadoPor,
      porcentaje_global_actividad: porcentajeGlobalActividad,
      resumen_observaciones: {
        total: resumenObservaciones.total,
        solventadas: resumenObservaciones.solventadas,
        parcialmente_solventadas: resumenObservaciones.parcialmenteSolventadas,
        no_solventadas: resumenObservaciones.noSolventadas,
      },
      observaciones: this.mapearObservacionesSnapshot(
        resultado.observacionesSnapshot,
        tipo,
        secuenciasArrastradas,
      ),
      mensaje,
    };
  }
}
