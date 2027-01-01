// frontend/src/services/subactividades.adapter.ts
// Funciones puras (Adaptadores) que convierten los DTOs (snake_case) del módulo de entrega del Contralor
// e histórico compartido a contratos UI (camelCase).
// Aplica los estándares del Sprint 3:
//   - Fechas en DD/MM/AAAA y zona horaria GMT-6 (America/Mexico_City) vía src/lib/date-formatter.ts
//   - Semántica dinámica AUDITORIA (Observación/Obs) vs REVISION (Recomendación/Rec) vía src/lib/terminologia-actividad.ts

import {
  calcularDiasParaCierre,
  formatearFechaHoraLatam,
  formatearFechaLatam,
  formatearRangoFechasLatam,
} from '@/lib/date-formatter';
import { obtenerTerminologiaActividad } from '@/lib/terminologia-actividad';
import type {
  VistaEntregaSubActividadResponse,
  DetalleVersionHistoricaResponse,
  ObservacionActivaDto,
  EstadoSubActividadAPI,
  EstadoSolvenciaAPI,
  TipoSubActividadAPI,
  UltimaResolucionResumenDto,
} from '@/types/subactividades-api';
import {
  LIMITE_MAXIMO_PESO_BYTES,
  TIPOS_MIME_PERMITIDOS,
  type ArchivoEvidenciaUI,
  type CabeceraSubActividadProps,
  type ObservacionActivaUI,
  type UltimaResolucionUI,
  type DetallesOperacionUI,
  type NodoLineaTiempoHistorialUI,
  type PanelVersionHistoricaDetalleProps,
  type EvidenciaHistoricaItemUI,
  type ObservacionHistoricaItemUI,
  type SemáforoSubActividadUI,
  type ModoBuzonEvidencias,
} from '@/types/subactividades-contratos';
import type { ObservacionSolventadaUI } from '@/types/subactividades-supervision-contratos';

// ==========================================
// 1. UTILIDADES Y FORMATEADORES AUXILIARES
// ==========================================

/**
 * Convierte una fecha ISO 8601 UTC al formato regional DD/MM/AAAA (GMT-6).
 */
export const formatearFechaCorta = (fechaIso?: string | null): string => {
  return formatearFechaLatam(fechaIso);
};

/**
 * Convierte una fecha ISO 8601 UTC al formato regional DD/MM/AAAA, HH:mm hrs (GMT-6).
 */
export const formatearFechaConHora = (fechaIso?: string | null): string => {
  return formatearFechaHoraLatam(fechaIso);
};

/**
 * Formatea bytes numéricos a unidades legibles: "2.4 MB" o "450 KB"
 */
export const formatearPesoBytes = (bytes: number): string => {
  if (bytes === 0) return '0 KB';
  const k = 1024;
  const mb = bytes / (k * k);
  if (mb >= 1) {
    return `${mb.toFixed(1)} MB`;
  }
  const kb = bytes / k;
  return `${Math.round(kb)} KB`;
};

/**
 * Sanitiza nombres de archivo para compatibilidad en S3 y descargas (US_02)
 * Elimina acentos, eñes, paréntesis y espacios conflictivos manteniendo la extensión.
 */
export const sanitizarNombreArchivo = (nombreOriginal: string): string => {
  const partes = nombreOriginal.split('.');
  const extension = partes.length > 1 ? `.${partes.pop()}` : '';
  const base = partes.join('.');

  const baseLimpia = base
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // Quita tildes
    .replace(/ñ/g, 'n')
    .replace(/Ñ/g, 'N')
    .replace(/[^a-zA-Z0-9_-]/g, '_') // Reemplaza caracteres raros y espacios por guiones bajos
    .replace(/_+/g, '_'); // Evita guiones dobles

  return `${baseLimpia}${extension}`.toLowerCase();
};

/**
 * Valida un archivo antes de permitir su subida (US_02)
 * Verifica peso máximo (50MB) y tipo MIME permitido.
 */
export const validarArchivoCarga = (
  file: File,
): { esValido: boolean; error?: string } => {
  if (file.size > LIMITE_MAXIMO_PESO_BYTES) {
    return {
      esValido: false,
      error: `El archivo "${file.name}" supera el límite máximo de 50MB.`,
    };
  }

  const mimeValido = TIPOS_MIME_PERMITIDOS.includes(file.type);
  const ext = file.name.split('.').pop()?.toLowerCase();
  const extensionPermitida = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'zip'].includes(
    ext || '',
  );

  if (!mimeValido && !extensionPermitida) {
    return {
      esValido: false,
      error: `Formato de archivo no admitido (${ext || 'desconocido'}). Solo se aceptan PDF, Excel, Word, PPTX y ZIP.`,
    };
  }

  return { esValido: true };
};

/**
 * Determina el tipo de icono a pintar en base al nombre o extensión
 */
export const obtenerTipoIconoArchivo = (
  nombreArchivo: string,
): 'pdf' | 'excel' | 'word' | 'generico' => {
  const ext = nombreArchivo.split('.').pop()?.toLowerCase();
  if (ext === 'pdf') return 'pdf';
  if (ext === 'xls' || ext === 'xlsx') return 'excel';
  if (ext === 'doc' || ext === 'docx') return 'word';
  return 'generico';
};

function mapearBadgeSolvencia(estado?: EstadoSolvenciaAPI): {
  etiqueta: string;
  color: 'red' | 'amber' | 'emerald' | 'slate';
} {
  switch (estado) {
    case 'NO_SOLVENTADA':
      return { color: 'red', etiqueta: 'No Solventada' };
    case 'PARCIALMENTE_SOLVENTADA':
      return { color: 'amber', etiqueta: 'Parcialmente Solventada' };
    case 'SOLVENTADA':
      return { color: 'emerald', etiqueta: 'Solventada' };
    case 'PENDIENTE':
    default:
      return { color: 'slate', etiqueta: 'Pendiente de Revisión' };
  }
}

function extraerNumeroDesdeCorrelativo(correlativo: string, fallback: number): number {
  const match = correlativo.match(/(\d+)/);
  return match ? Number(match[1]) : fallback;
}

// ==========================================
// 2. ADAPTADORES DE COMPONENTES
// ==========================================

/**
 * Determina el modo en que se debe renderizar el buzón de evidencias según el estado y tipo de actividad
 */
export const determinarModoBuzonUI = (
  estado: EstadoSubActividadAPI,
  tipo: TipoSubActividadAPI = 'AUDITORIA',
): ModoBuzonEvidencias => {
  if (tipo === 'AUDITORIA') {
    switch (estado) {
      case 'SIN_EMPEZAR':
        return 'REQUIERE_OFICIO';
      case 'SOLICITADO':
        return 'ESPERANDO_OFICIO';
      case 'EN_PROGRESO':
      case 'DEVUELTA':
        return 'CARGA';
      case 'EN_REVISION':
        return 'BLOQUEADO';
      case 'AUTORIZADA':
      case 'CONCLUIDA':
      default:
        return 'OCULTO';
    }
  }

  switch (estado) {
    case 'SIN_EMPEZAR':
    case 'SOLICITADO':
    case 'EN_PROGRESO':
    case 'DEVUELTA':
      return 'CARGA';
    case 'EN_REVISION':
      return 'BLOQUEADO';
    case 'AUTORIZADA':
    case 'CONCLUIDA':
    default:
      return 'OCULTO';
  }
};

/**
 * Adapta los metadatos de la cabecera de la subactividad (US_01 / US_07)
 */
export const adaptarCabeceraSubActividadUI = (
  metaCabecera: VistaEntregaSubActividadResponse['meta_cabecera'],
  detallesOperacion: VistaEntregaSubActividadResponse['detalles_operacion'],
  esModoHistorico: boolean = false,
  versionVisualizada?: number,
): CabeceraSubActividadProps => {
  const diasRestantes = calcularDiasParaCierre(detallesOperacion.cierre_global_poa);
  const tipo = metaCabecera.tipo || 'AUDITORIA';
  const terminologia = obtenerTerminologiaActividad(tipo);

  const semaforo = adaptarSemaforoUI(
    metaCabecera.etiqueta_semaforo,
    diasRestantes,
    detallesOperacion.estado_actual,
    tipo,
  );

  const actividadFolio =
    metaCabecera.actividad_folio || metaCabecera.folio.split('.')[0] || '05';
  const etiquetaActividad = metaCabecera.actividad_titulo
    ? `Actividad ${actividadFolio} — ${metaCabecera.actividad_titulo}`
    : `Actividad ${actividadFolio}`;

  return {
    actividadId: metaCabecera.actividad_id,
    actividadFolio,
    actividadTitulo: metaCabecera.actividad_titulo,
    folio: `Folio ${metaCabecera.folio}`,
    titulo: metaCabecera.titulo,
    centroClave: metaCabecera.centro_clave,
    versionTexto: esModoHistorico
      ? `Viendo Versión ${versionVisualizada ?? ''}`
      : `Versión ${metaCabecera.version_actual}`,
    esModoHistorico,
    semaforo,
    tipoActividad: tipo,
    tipoEtiqueta: terminologia.etiquetaTipo,
    breadcrumbs: [
      { etiqueta: 'Actividades Programadas', href: '/contralor/actividades' },
      { etiqueta: etiquetaActividad },
      { etiqueta: `Subactividad ${metaCabecera.folio}`, esActual: true },
    ],
  };
};

/**
 * Adapta las evidencias preexistentes en el borrador al modelo visual de la lista
 */
export const adaptarEvidenciasBorradorUI = (
  evidenciasDto: VistaEntregaSubActividadResponse['buzon_borrador']['evidencias'],
): ArchivoEvidenciaUI[] => {
  return (evidenciasDto || []).map((ev) => ({
    id: ev.id,
    nombreOriginal: ev.nombre_archivo,
    nombreSanitizado: sanitizarNombreArchivo(ev.nombre_archivo),
    pesoFormateado: `${ev.peso_mb} MB`,
    pesoBytes: Math.round(ev.peso_mb * 1024 * 1024),
    tipoMime: 'application/pdf',
    progresoPorcentaje: 100,
    estadoCarga: 'BORRADOR_CONFIRMADO',
    urlDescarga: ev.url_descarga,
  }));
};

/**
 * Adapta el semáforo y la advertencia de vencimiento (US_01)
 */
export const adaptarSemaforoUI = (
  etiquetaApi: string,
  diasParaCierre: number,
  estadoSubactividad: EstadoSubActividadAPI,
  tipo?: TipoSubActividadAPI,
): SemáforoSubActividadUI => {
  if (tipo === 'REVISION') {
    return {
      etiqueta: 'Revisión Preventiva',
      esAlerta: false,
      claseBadge:
        'bg-slate-100 text-slate-700 border border-slate-200 px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2',
    };
  }

  const esProximoAVencer =
    diasParaCierre <= 7 &&
    diasParaCierre >= 0 &&
    (estadoSubactividad === 'EN_PROGRESO' || estadoSubactividad === 'DEVUELTA');

  if (esProximoAVencer) {
    return {
      etiqueta: 'Próximo a Vencer',
      esAlerta: true,
      claseBadge:
        'bg-amber-50 text-amber-700 border border-amber-200 px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2',
    };
  }

  return {
    etiqueta: etiquetaApi || 'En tiempo',
    esAlerta: false,
    claseBadge:
      'bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2',
  };
};

/**
 * Adapta las observaciones/recomendaciones activas (abiertas) de la versión actual (US_01 / US_07)
 */
export const adaptarObservacionesActivasUI = (
  obsDto: ObservacionActivaDto[],
  tipo: TipoSubActividadAPI = 'AUDITORIA',
): ObservacionActivaUI[] => {
  const terminologia = obtenerTerminologiaActividad(tipo);

  return (obsDto || []).map((obs, index) => {
    const { color, etiqueta } = mapearBadgeSolvencia(obs.estado);
    const numeroSecuencia =
      obs.numero_secuencia ?? extraerNumeroDesdeCorrelativo(obs.correlativo, index + 1);

    return {
      id: obs.id,
      numeroSecuencia,
      correlativo: obs.correlativo || terminologia.formatearCorrelativo(numeroSecuencia),
      descripcion: obs.descripcion,
      estadoSolvencia: obs.estado,
      estadoSolvenciaEtiqueta: etiqueta,
      colorBadge: color,
      versionOrigen: obs.version_origen,
      versionSolventada: obs.version_solventada ?? null,
    };
  });
};

/**
 * Adapta las observaciones/recomendaciones solventadas para el acordeón verde desplegable (US_07)
 * Compatible 100% con el contrato AcordeonSolventadasProps (permiteReapertura={false}).
 */
export const adaptarObservacionesSolventadasUI = (
  obsDto: ObservacionActivaDto[] | undefined,
  tipo: TipoSubActividadAPI = 'AUDITORIA',
): ObservacionSolventadaUI[] => {
  const terminologia = obtenerTerminologiaActividad(tipo);

  return (obsDto || []).map((obs, index) => {
    const numeroSecuencia =
      obs.numero_secuencia ?? extraerNumeroDesdeCorrelativo(obs.correlativo, index + 1);

    return {
      id: obs.id,
      numeroSecuencia,
      correlativo: obs.correlativo || terminologia.formatearCorrelativo(numeroSecuencia),
      correlativoCorto: terminologia.formatearCorrelativoCorto(numeroSecuencia),
      descripcion: obs.descripcion,
      versionOrigen: obs.version_origen ?? 1,
      versionSolventada: obs.version_solventada ?? null,
    };
  });
};

/**
 * Adapta el resumen de la última resolución emitida por Jefatura (US_07)
 */
export const adaptarUltimaResolucionUI = (
  dto?: UltimaResolucionResumenDto | null,
): UltimaResolucionUI | null => {
  if (!dto) return null;

  let estadoDictamenTexto = 'En Revisión';
  if (dto.estado_dictamen === 'APROBADA') {
    estadoDictamenTexto = dto.autorizada_con_pendientes
      ? 'Aprobada con Salvedades'
      : 'Aprobada por Jefatura';
  } else if (dto.estado_dictamen === 'DEVUELTA_CON_OBSERVACIONES') {
    estadoDictamenTexto = 'Devuelta por Jefatura';
  }

  return {
    version: dto.version,
    estadoDictamen: dto.estado_dictamen,
    estadoDictamenTexto,
    comentarioDictamen: dto.comentario_dictamen,
    autorizadaConPendientes: dto.autorizada_con_pendientes,
    fechaDictamenTexto: dto.fecha_dictamen
      ? formatearFechaHoraLatam(dto.fecha_dictamen)
      : null,
    dictaminadoPorNombre: dto.dictaminado_por?.nombre_completo ?? null,
  };
};

/**
 * Adapta los detalles de operación de la ficha técnica lateral (fechas DD/MM/AAAA GMT-6)
 */
export const adaptarDetallesOperacionUI = (
  dto: VistaEntregaSubActividadResponse['detalles_operacion'],
  tipo: TipoSubActividadAPI = 'AUDITORIA',
): DetallesOperacionUI => {
  const diasRestantes = calcularDiasParaCierre(dto.cierre_global_poa);

  let estadoTexto = 'En Progreso';
  let color: DetallesOperacionUI['estadoColor'] = 'slate';

  switch (dto.estado_actual) {
    case 'SIN_EMPEZAR':
      if (tipo === 'AUDITORIA') {
        estadoTexto = 'Requiere Oficio de Inicio';
        color = 'amber';
      } else {
        estadoTexto = 'Lista para Iniciar (En Progreso)';
        color = 'amber';
      }
      break;
    case 'SOLICITADO':
      estadoTexto = 'Oficio Solicitado (En Espera)';
      color = 'amber';
      break;
    case 'DEVUELTA':
      estadoTexto = 'Devuelta por Jefatura';
      color = 'red';
      break;
    case 'EN_PROGRESO':
      estadoTexto = 'En Progreso';
      color = 'amber';
      break;
    case 'EN_REVISION':
      estadoTexto = 'En Revisión de Jefatura';
      color = 'purple';
      break;
    case 'AUTORIZADA':
    case 'CONCLUIDA':
      estadoTexto = 'Concluida';
      color = 'emerald';
      break;
  }

  return {
    estadoActualTexto: estadoTexto,
    estadoColor: color,
    periodoEjecucionTexto: formatearRangoFechasLatam(
      dto.periodo_ejecucion.inicio,
      dto.periodo_ejecucion.fin,
    ),
    duracionSemanasTexto: `${dto.duracion_estimada_semanas} Semanas Totales`,
    cierreGlobalPoaTexto: formatearFechaLatam(dto.cierre_global_poa),
    diasParaCierreGlobal: diasRestantes,
    esProximoAVencer: diasRestantes <= 7 && diasRestantes >= 0,
  };
};

/**
 * Adapta los nodos de la línea de tiempo del historial (US_03 / US_07)
 */
export const adaptarHistorialVersionesUI = (
  versionesDto: VistaEntregaSubActividadResponse['historial_versiones'],
  versionSeleccionadaId: string | null,
  onClickVerVersion: (idVersion: string) => void,
): NodoLineaTiempoHistorialUI[] => {
  return (versionesDto || []).map((v, index) => {
    const esSeleccionada = versionSeleccionadaId === v.id;
    let color: NodoLineaTiempoHistorialUI['colorPunto'] = 'slate';

    if (
      v.estado_operativo === 'DEVUELTA' ||
      v.estado_dictamen === 'DEVUELTA_CON_OBSERVACIONES' ||
      v.etiqueta.includes('Devuelto')
    ) {
      color = 'red';
    } else if (
      v.estado_operativo === 'EN_REVISION' ||
      v.estado_dictamen === 'EN_REVISION' ||
      v.etiqueta.includes('Revisión')
    ) {
      color = 'indigo';
    } else if (
      v.estado_operativo === 'AUTORIZADA' ||
      v.estado_operativo === 'CONCLUIDA' ||
      v.estado_dictamen === 'APROBADA'
    ) {
      color = 'emerald';
    }

    return {
      idVersion: v.id,
      numeroVersion: v.version ?? versionesDto.length - index,
      tituloEvento: v.etiqueta,
      fechaTexto: formatearFechaHoraLatam(v.fecha),
      esVersionActual: v.es_version_actual,
      estaSeleccionadaEnVista: esSeleccionada,
      estadoDictamen: v.estado_dictamen ?? v.estado_operativo,
      colorPunto: color,
      tieneObservaciones: Boolean(v.tiene_observaciones),
      tieneEvidencias: Boolean(v.tiene_archivos_subidos),
      autorizadaConPendientes: Boolean(v.autorizada_con_pendientes),
      onClickSeleccionarVersion: (id) => onClickVerVersion(id),
    };
  });
};

/**
 * Adapta el detalle completo inmutable de una versión histórica seleccionada (US_03 / US_07)
 */
export const adaptarDetalleVersionHistoricaUI = (
  dto: DetalleVersionHistoricaResponse,
  onDescargarArchivo: (archivoId: string) => void | Promise<void>,
  onPrevisualizarArchivo?: (archivoId: string) => void | Promise<void>,
  tipoFallback: TipoSubActividadAPI = 'AUDITORIA',
): PanelVersionHistoricaDetalleProps => {
  const tipo = dto.tipo || tipoFallback;
  const terminologia = obtenerTerminologiaActividad(tipo);

  const evidenciasUI: EvidenciaHistoricaItemUI[] = (dto.evidencias || []).map((ev) => {
    const esPdf =
      ev.tipo_mime?.toLowerCase().includes('pdf') ||
      ev.nombre.toLowerCase().endsWith('.pdf');
    const permitePrevisualizacion = ev.permite_previsualizacion ?? esPdf;

    return {
      id: ev.id,
      nombre: ev.nombre,
      pesoFormateado: ev.peso_formateado,
      fechaSubidaTexto: `Subido el ${formatearFechaLatam(ev.fecha_subida)}`,
      tipoIcono: obtenerTipoIconoArchivo(ev.nombre),
      tipoMime: ev.tipo_mime,
      permitePrevisualizacion,
      estaCargandoPreview: false,
      estaDescargando: false,
      onPrevisualizar: onPrevisualizarArchivo
        ? () => onPrevisualizarArchivo(ev.id)
        : undefined,
      onDescargar: () => onDescargarArchivo(ev.id),
    };
  });

  let resolucionTexto = 'Devuelta al Contralor';
  if (
    dto.estado_dictamen === 'APROBADA' ||
    dto.resolucion_estado === 'APROBADA' ||
    dto.resolucion_estado === 'AUTORIZADA' ||
    dto.resolucion_estado === 'CONCLUIDA'
  ) {
    resolucionTexto = dto.autorizada_con_pendientes
      ? 'Aprobada con Salvedades'
      : 'Aprobada por Jefatura';
  } else if (
    dto.estado_dictamen === 'EN_REVISION' ||
    dto.resolucion_estado === 'EN_REVISION'
  ) {
    resolucionTexto = 'Enviada a Revisión';
  }

  const observacionesHistoricas: ObservacionHistoricaItemUI[] = (
    dto.observaciones || []
  ).map((o) => {
    const badge = o.estado_solvencia
      ? mapearBadgeSolvencia(o.estado_solvencia)
      : undefined;

    return {
      id: o.id,
      numero: o.numero,
      correlativo: o.correlativo || terminologia.formatearCorrelativo(o.numero),
      correlativoCorto: terminologia.formatearCorrelativoCorto(o.numero),
      texto: o.texto,
      estadoSolvencia: o.estado_solvencia,
      estadoSolvenciaEtiqueta: badge?.etiqueta,
      colorBadge: badge?.color,
      versionOrigen: o.version_origen,
      versionSolventada: o.version_solventada ?? null,
    };
  });

  return {
    actividadFolio: dto.actividad_folio,
    actividadTitulo: dto.actividad_titulo,
    folioSubactividad: dto.folio,
    centroClave: dto.centro_clave,
    tituloSubactividad: dto.titulo_subactividad,
    tipoActividad: tipo,
    tipoEtiqueta: terminologia.etiquetaTipo,
    versionNumero: dto.version_visualizada,
    esVersionActual: dto.es_version_actual,
    fechaEnvioTexto: formatearFechaHoraLatam(dto.fecha_envio_contralor),
    enviadoPor: dto.enviado_por
      ? {
          id: dto.enviado_por.id,
          nombreCompleto: dto.enviado_por.nombre_completo,
        }
      : null,
    comentarioEnvioContralor: dto.mensaje_envio,
    evidencias: evidenciasUI,
    resolucionJefaturaTexto: resolucionTexto,
    estadoDictamen: dto.estado_dictamen,
    autorizadaConPendientes: Boolean(dto.autorizada_con_pendientes),
    comentarioDictamen: dto.comentario_dictamen ?? null,
    dictaminadoPorId: dto.dictaminado_por?.id ?? null,
    dictaminadoPorNombre: dto.dictaminado_por?.nombre_completo ?? null,
    fechaDictamenTexto: dto.fecha_dictamen
      ? formatearFechaHoraLatam(dto.fecha_dictamen)
      : null,
    observacionesHistoricas,
  };
};
