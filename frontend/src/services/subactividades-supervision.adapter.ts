// frontend/src/services/subactividades-supervision.adapter.ts
// Funciones puras de transformación DTO (snake_case) -> Contratos UI (camelCase)
// para el módulo de Supervisión y Dictamen de Subactividades (Rol JEFA).
// Utiliza estrictamente date-formatter.ts (DD/MM/AAAA, GMT-6) y terminologia-actividad.ts (Obs vs. Rec).

import {
  formatearFechaConHoraEnProsa,
  formatearFechaHoraLatam,
  formatearFechaLatam,
  formatearRangoFechasLatam,
} from '@/lib/date-formatter';
import { obtenerTerminologiaActividad } from '@/lib/terminologia-actividad';
import type {
  EntregaSupervisionActualDto,
  EstadoSolvenciaEvaluacionApi,
  EstadoSolvenciaNuevaApi,
  EstadoSubActividadSupervisionApi,
  HistorialVersionSupervisionDto,
  InformacionPlantelSupervisionDto,
  MetaCabeceraSupervisionDto,
  VistaSupervisionResponseDto,
} from '@/types/subactividades-supervision-api';
import type {
  CabeceraSupervisionProps,
  EvidenciaSupervisionItemUI,
  HallazgoPendienteModalUI,
  HistorialSupervisionProps,
  InformacionPlantelProps,
  ModalCierreSalvedadesProps,
  NodoHistorialSupervisionUI,
  NuevaObservacionEditableUI,
  ObservacionArrastradaEditableUI,
  ObservacionSoloLecturaUI,
  ObservacionSolventadaUI,
  PanelDictamenObservacionesProps,
  PanelEvidenciasSupervisionProps,
  ResumenSolvenciaVivoUI,
  TipoIconoArchivoUI,
  VistaSoloLecturaSupervisionProps,
} from '@/types/subactividades-supervision-contratos';
import {
  MIN_CARACTERES_SALVEDADES,
  type ConteoSalvedadesState,
  type NuevaObservacionDraft,
  type ObservacionArrastradaDraft,
} from '@/store/subactividades-supervision.store';

// ==========================================
// 1. UTILIDADES AUXILIARES DE ADAPTACIÓN
// ==========================================

function resolverIconoYFormatoArchivo(
  tipoMime: string,
  nombreArchivo: string,
): { tipoIcono: TipoIconoArchivoUI; etiquetaFormato: string } {
  const mime = tipoMime.toLowerCase();
  const nombre = nombreArchivo.toLowerCase();

  if (mime.includes('pdf') || nombre.endsWith('.pdf')) {
    return { tipoIcono: 'pdf', etiquetaFormato: 'PDF' };
  }
  if (
    mime.includes('spreadsheet') ||
    mime.includes('excel') ||
    nombre.endsWith('.xlsx') ||
    nombre.endsWith('.xls')
  ) {
    return { tipoIcono: 'excel', etiquetaFormato: 'Excel' };
  }
  if (
    mime.includes('wordprocessingml') ||
    mime.includes('msword') ||
    nombre.endsWith('.docx') ||
    nombre.endsWith('.doc')
  ) {
    return { tipoIcono: 'word', etiquetaFormato: 'Word' };
  }
  if (
    mime.includes('presentation') ||
    mime.includes('powerpoint') ||
    nombre.endsWith('.pptx') ||
    nombre.endsWith('.ppt')
  ) {
    return { tipoIcono: 'ppt', etiquetaFormato: 'PowerPoint' };
  }
  if (mime.includes('zip') || nombre.endsWith('.zip')) {
    return { tipoIcono: 'zip', etiquetaFormato: 'ZIP' };
  }

  return { tipoIcono: 'generico', etiquetaFormato: 'Archivo' };
}

function etiquetaEstadoPrevio(
  estadoOriginal: EstadoSolvenciaEvaluacionApi,
  fueReabierta: boolean,
): string {
  if (fueReabierta) return 'Reabierta por regresión';
  switch (estadoOriginal) {
    case 'NO_SOLVENTADA':
      return 'Previo: No Solventada';
    case 'PARCIALMENTE_SOLVENTADA':
      return 'Previo: Parcial';
    case 'SOLVENTADA':
      return 'Previo: Solventada';
  }
}

export function calcularResumenSolvenciaVivo(
  arrastradas: ObservacionArrastradaDraft[],
  nuevas: NuevaObservacionDraft[],
): ResumenSolvenciaVivoUI {
  let solventadas = 0;
  let parcialmenteSolventadas = 0;
  let noSolventadas = 0;

  for (const item of arrastradas) {
    if (item.estado_solvencia === 'SOLVENTADA') solventadas += 1;
    else if (item.estado_solvencia === 'PARCIALMENTE_SOLVENTADA') {
      parcialmenteSolventadas += 1;
    } else {
      noSolventadas += 1;
    }
  }

  for (const item of nuevas) {
    if (item.estado_solvencia === 'PARCIALMENTE_SOLVENTADA') {
      parcialmenteSolventadas += 1;
    } else {
      noSolventadas += 1;
    }
  }

  return {
    total: solventadas + parcialmenteSolventadas + noSolventadas,
    solventadas,
    parcialmenteSolventadas,
    noSolventadas,
    abiertasTotales: parcialmenteSolventadas + noSolventadas,
  };
}

// ==========================================
// 2. ADAPTADORES POR SECCIÓN DE PANTALLA
// ==========================================

export function adaptarCabeceraSupervisionUI(
  meta: MetaCabeceraSupervisionDto,
): CabeceraSupervisionProps {
  const terminologia = obtenerTerminologiaActividad(meta.tipo);

  let versionTexto = 'Sin entregas';
  if (meta.version_actual > 0) {
    versionTexto =
      meta.estado_actual === 'EN_REVISION'
        ? `Versión ${meta.version_actual} en Revisión`
        : `Versión ${meta.version_actual}`;
  }

  return {
    actividadId: meta.actividad_id,
    actividadFolio: meta.actividad_folio,
    actividadTitulo: meta.actividad_titulo,
    folio: meta.folio,
    titulo: meta.titulo,
    tipo: meta.tipo,
    tipoEtiqueta: terminologia.etiquetaTipo,
    claseBadgeTipo: terminologia.claseBadgeTipo,
    centroClave: meta.centro_clave,
    versionActual: meta.version_actual,
    versionTexto,
    estadoActual: meta.estado_actual,
    semaforo: meta.semaforo,
    etiquetaSemaforo: meta.etiqueta_semaforo,
    esAlertaSemaforo:
      meta.semaforo === 'CRITICO' || meta.semaforo === 'PRECAUCION',
    permiteDictamen: meta.permite_dictamen,
    esRezago: meta.es_rezago,
    breadcrumbs: [
      { etiqueta: 'Directorio de Actividades', href: '/jefa/actividades' },
      {
        etiqueta: `Actividad ${meta.actividad_folio} — ${meta.actividad_titulo}`,
        href: '/jefa/actividades',
      },
      { etiqueta: `Subactividad ${meta.folio}`, esActual: true },
    ],
  };
}

export function adaptarInformacionPlantelUI(
  info: InformacionPlantelSupervisionDto,
): InformacionPlantelProps {
  const unidadSemanas =
    info.duracion_estimada_semanas === 1 ? 'semana' : 'semanas';
  const contralorNombreLimpio = info.contralor_nombre?.trim() || null;

  return {
    centroId: info.centro_id,
    centroClave: info.centro_clave,
    centroNombre: info.centro_nombre,
    contralorNombre: contralorNombreLimpio ?? 'Sin asignar',
    contralorSinAsignar: contralorNombreLimpio === null,
    periodoAsignadoTexto: formatearRangoFechasLatam(
      info.periodo_ejecucion.inicio,
      info.periodo_ejecucion.fin,
    ),
    duracionSemanasTexto: `${info.duracion_estimada_semanas} ${unidadSemanas}`,
    cierreGlobalPoaTexto: formatearFechaLatam(info.cierre_global_poa),
  };
}

export function adaptarPanelEvidenciasSupervisionUI(
  entrega: EntregaSupervisionActualDto,
  evidenciaPreviewCargandoId: string | null,
  evidenciaDescargandoId: string | null,
  handlers: {
    onPrevisualizar: (archivoId: string) => void | Promise<void>;
    onDescargar: (archivoId: string) => void | Promise<void>;
  },
): PanelEvidenciasSupervisionProps | null {
  if (!entrega) return null;

  const evidenciasUI: EvidenciaSupervisionItemUI[] = entrega.evidencias.map((ev) => {
    const { tipoIcono, etiquetaFormato } = resolverIconoYFormatoArchivo(
      ev.tipo_mime,
      ev.nombre_original,
    );

    return {
      id: ev.id,
      nombreOriginal: ev.nombre_original,
      pesoFormateado: ev.peso_formateado,
      tipoMime: ev.tipo_mime,
      tipoIcono,
      etiquetaFormato,
      permitePrevisualizacion: ev.permite_previsualizacion,
      fechaSubidaTexto: `Subido ${formatearFechaHoraLatam(ev.fecha_subida)}`,
      estaCargandoPreview: evidenciaPreviewCargandoId === ev.id,
      estaDescargando: evidenciaDescargandoId === ev.id,
    };
  });

  const total = evidenciasUI.length;
  const totalArchivosTexto =
    total === 1 ? '1 Archivo Adjunto' : `${total} Archivos Adjuntos`;

  return {
    versionNumero: entrega.version,
    fechaEnvioTexto: formatearFechaConHoraEnProsa(entrega.fecha_envio),
    enviadoPor: entrega.enviado_por
      ? {
          id: entrega.enviado_por.id,
          nombreCompleto: entrega.enviado_por.nombre_completo,
        }
      : null,
    totalArchivosTexto,
    comentarioContralor: entrega.comentarios_entrega,
    evidencias: evidenciasUI,
    onPrevisualizar: handlers.onPrevisualizar,
    onDescargar: handlers.onDescargar,
  };
}

export function adaptarPanelDictamenSupervisionUI(
  vistaRaw: VistaSupervisionResponseDto,
  arrastradas: ObservacionArrastradaDraft[],
  nuevas: NuevaObservacionDraft[],
  comentarioDictamen: string,
  estaEnviando: boolean,
  errorValidacion: string | null,
  handlers: {
    onReabrirSolventada: (numeroSecuencia: number) => void;
    onCambiarEstadoArrastrada: (
      numeroSecuencia: number,
      estado: EstadoSolvenciaEvaluacionApi,
    ) => void;
    onActualizarTextoArrastrada: (
      numeroSecuencia: number,
      descripcion: string,
    ) => void;
    onAgregarNueva: () => void;
    onCambiarEstadoNueva: (
      tempId: string,
      estado: EstadoSolvenciaNuevaApi,
    ) => void;
    onActualizarTextoNueva: (tempId: string, descripcion: string) => void;
    onEliminarNueva: (tempId: string) => void;
    onChangeComentarioDictamen: (texto: string) => void;
    onDevolver: () => void | Promise<void>;
    onAutorizar: () => void | Promise<void>;
  },
): PanelDictamenObservacionesProps | null {
  if (!vistaRaw.meta_cabecera.permite_dictamen) return null;

  const tipo = vistaRaw.meta_cabecera.tipo;
  const terminologia = obtenerTerminologiaActividad(tipo);
  const resumen = calcularResumenSolvenciaVivo(arrastradas, nuevas);

  const solventadas: ObservacionSolventadaUI[] = [];
  const arrastradasEditables: ObservacionArrastradaEditableUI[] = [];

  for (const item of arrastradas) {
    const perteneceAAcordeonSolventadas =
      item.estado_original === 'SOLVENTADA' && !item.fue_reabierta;

    if (perteneceAAcordeonSolventadas) {
      solventadas.push({
        id: item.id,
        numeroSecuencia: item.numero_secuencia,
        correlativo: terminologia.formatearCorrelativo(item.numero_secuencia),
        correlativoCorto: terminologia.formatearCorrelativoCorto(
          item.numero_secuencia,
        ),
        descripcion: item.descripcion,
        versionOrigen: item.version_origen,
        versionSolventada: item.version_solventada,
      });
    } else {
      arrastradasEditables.push({
        id: item.id,
        numeroSecuencia: item.numero_secuencia,
        correlativo: terminologia.formatearCorrelativo(item.numero_secuencia),
        correlativoCorto: terminologia.formatearCorrelativoCorto(
          item.numero_secuencia,
        ),
        descripcion: item.descripcion,
        estadoSolvencia: item.estado_solvencia,
        estadoPrevioEtiqueta: etiquetaEstadoPrevio(
          item.estado_original,
          item.fue_reabierta,
        ),
        versionOrigen: item.version_origen,
        fueReabierta: item.fue_reabierta,
      });
    }
  }

  const nuevasEditables: NuevaObservacionEditableUI[] = nuevas.map(
    (item, idx) => {
      const numeroSecuenciaPreview =
        vistaRaw.siguiente_numero_secuencia + idx;
      return {
        tempId: item.tempId,
        numeroSecuenciaPreview,
        correlativo: terminologia.formatearCorrelativo(numeroSecuenciaPreview),
        correlativoCorto: terminologia.formatearCorrelativoCorto(
          numeroSecuenciaPreview,
        ),
        descripcion: item.descripcion,
        estadoSolvencia: item.estado_solvencia,
      };
    },
  );

  const siguienteNumeroSecuencia =
    vistaRaw.siguiente_numero_secuencia + nuevas.length;

  return {
    tipo,
    versionActual: vistaRaw.meta_cabecera.version_actual,
    siguienteNumeroSecuencia,
    resumen,
    solventadas,
    arrastradas: arrastradasEditables,
    nuevas: nuevasEditables,
    comentarioDictamen,
    estaEnviando,
    puedeDevolver: !estaEnviando && resumen.abiertasTotales >= 1,
    errorValidacion,
    ...handlers,
  };
}

function resolverBannerSoloLectura(
  estado: EstadoSubActividadSupervisionApi,
  entrega: EntregaSupervisionActualDto,
): {
  etiquetaBanner: string;
  subtituloBanner: string;
  colorBanner: 'emerald' | 'red' | 'purple' | 'slate' | 'amber';
} {
  const fechaTexto = entrega?.fecha_dictamen
    ? formatearFechaConHoraEnProsa(entrega.fecha_dictamen)
    : null;
  const autor = entrega?.dictaminado_por?.nombre_completo;

  switch (estado) {
    case 'SIN_EMPEZAR':
      return {
        etiquetaBanner: 'Sin Empezar',
        subtituloBanner:
          'La subactividad aún no ha sido iniciada ni cuenta con entregas pendientes de dictamen.',
        colorBanner: 'slate',
      };
    case 'SOLICITADO':
      return {
        etiquetaBanner: 'Oficio Solicitado',
        subtituloBanner:
          'Pendiente de autorización de oficio de arranque. Esta vista se encuentra en modo solo lectura.',
        colorBanner: 'purple',
      };
    case 'EN_PROGRESO':
      return {
        etiquetaBanner: 'En Progreso por el Contralor',
        subtituloBanner:
          'Aún no hay una entrega enviada a revisión para dictaminar.',
        colorBanner: 'slate',
      };
    case 'DEVUELTA':
      return {
        etiquetaBanner: 'Devuelta al Contralor (En espera de ajuste)',
        subtituloBanner:
          fechaTexto && autor && entrega
            ? `Último dictamen emitido el ${fechaTexto} por ${autor} sobre la Versión ${entrega.version}. Se muestra en modo solo lectura hasta recibir una nueva versión.`
            : 'Se muestra el último dictamen inmutable hasta recibir una nueva versión del Contralor.',
        colorBanner: 'red',
      };
    case 'CONCLUIDA':
      return {
        etiquetaBanner: 'Subactividad Concluida',
        subtituloBanner:
          fechaTexto && autor && entrega
            ? `Dictamen emitido el ${fechaTexto} por ${autor} sobre la Versión ${entrega.version}. Esta vista es de solo lectura.`
            : 'Esta subactividad se encuentra concluida y en modo solo lectura.',
        colorBanner: 'emerald',
      };
    case 'EN_REVISION':
    default:
      return {
        etiquetaBanner: 'En Revisión (Solo Lectura)',
        subtituloBanner:
          'El POA asociado no permite emitir dictamen en este momento.',
        colorBanner: 'amber',
      };
  }
}

export function adaptarVistaSoloLecturaSupervisionUI(
  vistaRaw: VistaSupervisionResponseDto,
): VistaSoloLecturaSupervisionProps | null {
  if (vistaRaw.meta_cabecera.permite_dictamen) return null;

  const tipo = vistaRaw.meta_cabecera.tipo;
  const terminologia = obtenerTerminologiaActividad(tipo);
  const entrega = vistaRaw.entrega_actual;
  const banner = resolverBannerSoloLectura(
    vistaRaw.meta_cabecera.estado_actual,
    entrega,
  );

  const observaciones: ObservacionSoloLecturaUI[] = [
    ...vistaRaw.observaciones_para_evaluar,
  ]
    .sort((a, b) => a.numero_secuencia - b.numero_secuencia)
    .map((obs) => ({
      id: obs.id,
      numeroSecuencia: obs.numero_secuencia,
      correlativoCorto: terminologia.formatearCorrelativoCorto(
        obs.numero_secuencia,
      ),
      descripcion: obs.descripcion,
      estadoSolvencia: obs.estado_solvencia,
      versionOrigen: obs.version_origen,
      versionSolventada: obs.version_solventada,
    }));

  const cantidadPendientesAlCierre = observaciones.filter(
    (obs) => obs.estadoSolvencia !== 'SOLVENTADA',
  ).length;

  return {
    tipo,
    estadoActual: vistaRaw.meta_cabecera.estado_actual,
    etiquetaBanner: banner.etiquetaBanner,
    subtituloBanner: banner.subtituloBanner,
    colorBanner: banner.colorBanner,
    versionNumero: entrega?.version ?? null,
    enviadoPor: entrega?.enviado_por
      ? {
          id: entrega.enviado_por.id,
          nombreCompleto: entrega.enviado_por.nombre_completo,
        }
      : null,
    autorizadaConPendientes: entrega?.autorizada_con_pendientes ?? false,
    cantidadPendientesAlCierre,
    comentarioDictamen: entrega?.comentario_dictamen ?? null,
    dictaminadoPorNombre: entrega?.dictaminado_por?.nombre_completo ?? null,
    fechaDictamenTexto: entrega?.fecha_dictamen
      ? formatearFechaConHoraEnProsa(entrega.fecha_dictamen)
      : null,
    observaciones,
  };
}

export function adaptarModalSalvedadesUI(
  vistaRaw: VistaSupervisionResponseDto | null,
  arrastradas: ObservacionArrastradaDraft[],
  nuevas: NuevaObservacionDraft[],
  modalState: {
    estaAbierto: boolean;
    justificacion: string;
    conteo: ConteoSalvedadesState;
    estaConfirmando: boolean;
    errorEnvio: string | null;
  },
  handlers: {
    onChangeJustificacion: (texto: string) => void;
    onCancelar: () => void;
    onConfirmar: () => void | Promise<void>;
  },
): ModalCierreSalvedadesProps {
  const tipo = vistaRaw?.meta_cabecera.tipo ?? 'AUDITORIA';
  const terminologia = obtenerTerminologiaActividad(tipo);
  const siguienteBase = vistaRaw?.siguiente_numero_secuencia ?? 1;

  const pendientes: HallazgoPendienteModalUI[] = [];

  for (const item of arrastradas) {
    if (item.estado_solvencia !== 'SOLVENTADA') {
      pendientes.push({
        numeroSecuencia: item.numero_secuencia,
        correlativoCorto: terminologia.formatearCorrelativoCorto(
          item.numero_secuencia,
        ),
        descripcion: item.descripcion,
        estadoSolvencia: item.estado_solvencia,
      });
    }
  }

  nuevas.forEach((item, idx) => {
    const numero = siguienteBase + idx;
    pendientes.push({
      numeroSecuencia: numero,
      correlativoCorto: terminologia.formatearCorrelativoCorto(numero),
      descripcion: item.descripcion,
      estadoSolvencia: item.estado_solvencia,
    });
  });

  const resumenVivo = calcularResumenSolvenciaVivo(arrastradas, nuevas);
  const conteoFinal =
    modalState.conteo.totales > 0
      ? modalState.conteo
      : {
          totales: resumenVivo.abiertasTotales,
          noSolventadas: resumenVivo.noSolventadas,
          parcialmenteSolventadas: resumenVivo.parcialmenteSolventadas,
        };

  return {
    estaAbierto: modalState.estaAbierto,
    tipo,
    subActividadFolio: vistaRaw?.meta_cabecera.folio ?? '',
    centroClave: vistaRaw?.meta_cabecera.centro_clave ?? '',
    versionNumero:
      vistaRaw?.entrega_actual?.version ??
      vistaRaw?.meta_cabecera.version_actual ??
      1,
    pendientes,
    conteoPendientes: conteoFinal,
    justificacion: modalState.justificacion,
    minCaracteresJustificacion: MIN_CARACTERES_SALVEDADES,
    estaConfirmando: modalState.estaConfirmando,
    errorEnvio: modalState.errorEnvio,
    onChangeJustificacion: handlers.onChangeJustificacion,
    onCancelar: handlers.onCancelar,
    onConfirmar: handlers.onConfirmar,
  };
}

export function adaptarHistorialSupervisionUI(
  historial: HistorialVersionSupervisionDto[],
  versionHistoricaSeleccionadaId: string | null,
  onSeleccionarVersion: (versionId: string) => void,
  onVolverAVersionActual: () => void,
): HistorialSupervisionProps {
  const nodos: NodoHistorialSupervisionUI[] = historial.map((item) => {
    let colorPunto: NodoHistorialSupervisionUI['colorPunto'] = 'slate';
    if (item.es_version_actual) {
      if (item.estado_dictamen === 'APROBADA') colorPunto = 'emerald';
      else if (item.estado_dictamen === 'DEVUELTA_CON_OBSERVACIONES') {
        colorPunto = 'red';
      } else {
        colorPunto = 'blue';
      }
    }

    let etiquetaSecundaria: string | undefined;
    if (item.autorizada_con_pendientes) {
      etiquetaSecundaria = 'Con Salvedades';
    } else if (item.es_version_actual && item.estado_dictamen === 'EN_REVISION') {
      etiquetaSecundaria = 'Pendiente de Tu Validación';
    }

    const estaSeleccionada = versionHistoricaSeleccionadaId
      ? item.id === versionHistoricaSeleccionadaId
      : item.es_version_actual;

    return {
      idVersion: item.id,
      numeroVersion: item.version,
      tituloEvento: item.etiqueta,
      fechaTexto: formatearFechaHoraLatam(item.fecha),
      estadoOperativo: item.estado_operativo,
      estadoDictamen: item.estado_dictamen,
      esVersionActual: item.es_version_actual,
      estaSeleccionada,
      tieneObservaciones: item.tiene_observaciones,
      tieneArchivosSubidos: item.tiene_archivos_subidos,
      autorizadaConPendientes: item.autorizada_con_pendientes,
      colorPunto,
      etiquetaSecundaria,
      onSeleccionarVersion,
    };
  });

  return {
    nodos,
    estaEnVersionHistorica: versionHistoricaSeleccionadaId !== null,
    onVolverAVersionActual,
  };
}
