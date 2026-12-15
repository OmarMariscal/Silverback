// frontend/src/store/subactividades-supervision.store.ts
// Store de Zustand 5 para el módulo de Supervisión y Dictamen de Subactividades (Rol JEFA — US_04, US_05, US_06).
// Cumple estrictamente 05-arquitectura-frontend.md §4.1 (React 19 + Zustand 5):
//   - Almacena ÚNICAMENTE estado serializable y acciones estables.
//   - PROHIBIDO incluir computed getters que construyan objetos/arreglos/callbacks nuevos.
//   - La adaptación DTO -> UI se ejecuta en src/hooks/use-supervision-subactividad.ts con useMemo.

import { create } from 'zustand';
import { extraerErrorApi } from '@/services/api';
import {
  subactividadesSupervisionService,
  type SupervisionRequestOptions,
} from '@/services/subactividades-supervision.service';
import { subactividadesService } from '@/services/subactividades.service';
import type {
  DictamenAutorizacionResponseDto,
  DictamenDevolucionResponseDto,
  DictaminarAutorizacionRequestDto,
  DictaminarDevolucionRequestDto,
  EstadoSolvenciaEvaluacionApi,
  EstadoSolvenciaNuevaApi,
  LinkDescargaModoApi,
  ObservacionSupervisionDto,
  VersionDetalleContratoDto,
  VistaSupervisionResponseDto,
} from '@/types/subactividades-supervision-api';

// ==========================================
// 1. TIPOS DE ESTADO SERIALIZABLE DEL STORE
// ==========================================

export const MIN_CARACTERES_DESCRIPCION = 5;
export const MIN_CARACTERES_SALVEDADES = 15;

export interface ObservacionArrastradaDraft {
  id: string;
  numero_secuencia: number;
  descripcion: string;
  estado_solvencia: EstadoSolvenciaEvaluacionApi;
  estado_original: EstadoSolvenciaEvaluacionApi;
  version_origen: number;
  version_solventada: number | null;
  fue_reabierta: boolean;
}

export interface NuevaObservacionDraft {
  tempId: string;
  descripcion: string;
  estado_solvencia: EstadoSolvenciaNuevaApi;
}

export interface ConteoSalvedadesState {
  totales: number;
  noSolventadas: number;
  parcialmenteSolventadas: number;
}

export interface SupervisionSubActividadState {
  // --- A. Datos crudos y contexto ---
  subActividadId: string | null;
  vistaRaw: VistaSupervisionResponseDto | null;

  // --- B. Estado editable del dictamen (solo EN_REVISION) ---
  observacionesArrastradas: ObservacionArrastradaDraft[];
  nuevasObservaciones: NuevaObservacionDraft[];
  comentarioDictamen: string;

  // --- C. Modal de Cierre con Salvedades (409 CONFIRMACION_SALVEDADES_REQUERIDA) ---
  modalSalvedadesAbierto: boolean;
  justificacionSalvedades: string;
  conteoSalvedadesModal: ConteoSalvedadesState;
  errorModalSalvedades: string | null;

  // --- D. Inspección de versión histórica inmutable desde la barra lateral ---
  versionHistoricaSeleccionadaId: string | null;
  versionHistoricaDetalleRaw: VersionDetalleContratoDto | null;
  estaCargandoVersionHistorica: boolean;

  // --- E. Estados de carga, errores y avisos ---
  estaCargando: boolean;
  estaEnviandoDictamen: boolean;
  evidenciaPreviewCargandoId: string | null;
  evidenciaDescargandoId: string | null;
  errorCarga: string | null;
  esAccesoDenegado: boolean;
  errorValidacion: string | null;
  mensajeAvisoGlobal: string | null;

  // --- F. Acciones estables ---
  cargarVista: (
    subActividadId: string,
    options?: SupervisionRequestOptions,
  ) => Promise<void>;
  cambiarEstadoArrastrada: (
    numeroSecuencia: number,
    estado: EstadoSolvenciaEvaluacionApi,
  ) => void;
  reabrirObservacion: (
    numeroSecuencia: number,
    nuevoEstado?: EstadoSolvenciaNuevaApi,
  ) => void;
  reabrirObservacionSolventada: (
    numeroSecuencia: number,
    nuevoEstado?: EstadoSolvenciaNuevaApi,
  ) => void;
  actualizarTexto: (numeroSecuencia: number, descripcion: string) => void;
  agregarNueva: () => void;
  cambiarEstadoNueva: (tempId: string, estado: EstadoSolvenciaNuevaApi) => void;
  actualizarTextoNueva: (tempId: string, descripcion: string) => void;
  eliminarNueva: (tempId: string) => void;
  setComentarioDictamen: (texto: string) => void;
  setJustificacionSalvedades: (texto: string) => void;
  cerrarModalSalvedades: () => void;
  enviarDevolucion: (options?: SupervisionRequestOptions) => Promise<boolean>;
  enviarAutorizacion: (options?: SupervisionRequestOptions) => Promise<boolean>;
  confirmarAutorizacionConSalvedades: (
    options?: SupervisionRequestOptions,
  ) => Promise<boolean>;
  abrirEvidencia: (
    archivoId: string,
    modo: LinkDescargaModoApi,
    versionIdOverride?: string,
  ) => Promise<void>;
  seleccionarVersionHistorica: (versionId: string) => Promise<void>;
  volverAVersionActual: () => void;
  limpiarAvisoGlobal: () => void;
  reset: () => void;
}

// ==========================================
// 2. HELPERS PUROS INTERNOS DEL STORE
// ==========================================

function mapearArrastradasDesdeVista(
  observaciones: ObservacionSupervisionDto[],
): ObservacionArrastradaDraft[] {
  return [...observaciones]
    .sort((a, b) => a.numero_secuencia - b.numero_secuencia)
    .map((obs) => ({
      id: obs.id,
      numero_secuencia: obs.numero_secuencia,
      descripcion: obs.descripcion,
      estado_solvencia: obs.estado_solvencia,
      estado_original: obs.estado_solvencia,
      version_origen: obs.version_origen,
      version_solventada: obs.version_solventada,
      fue_reabierta: false,
    }));
}

function contarHallazgosAbiertos(
  arrastradas: ObservacionArrastradaDraft[],
  nuevas: NuevaObservacionDraft[],
): ConteoSalvedadesState {
  let noSolventadas = 0;
  let parcialmenteSolventadas = 0;

  for (const item of arrastradas) {
    if (item.estado_solvencia === 'NO_SOLVENTADA') noSolventadas += 1;
    else if (item.estado_solvencia === 'PARCIALMENTE_SOLVENTADA') {
      parcialmenteSolventadas += 1;
    }
  }

  for (const item of nuevas) {
    if (item.estado_solvencia === 'NO_SOLVENTADA') noSolventadas += 1;
    else if (item.estado_solvencia === 'PARCIALMENTE_SOLVENTADA') {
      parcialmenteSolventadas += 1;
    }
  }

  return {
    totales: noSolventadas + parcialmenteSolventadas,
    noSolventadas,
    parcialmenteSolventadas,
  };
}

function validarDescripciones(
  arrastradas: ObservacionArrastradaDraft[],
  nuevas: NuevaObservacionDraft[],
): string | null {
  for (const item of arrastradas) {
    if (item.descripcion.trim().length < MIN_CARACTERES_DESCRIPCION) {
      return `El hallazgo #${item.numero_secuencia} debe tener una descripción de al menos ${MIN_CARACTERES_DESCRIPCION} caracteres.`;
    }
  }

  for (let i = 0; i < nuevas.length; i += 1) {
    if (nuevas[i].descripcion.trim().length < MIN_CARACTERES_DESCRIPCION) {
      return `Todos los hallazgos nuevos deben tener una descripción de al menos ${MIN_CARACTERES_DESCRIPCION} caracteres.`;
    }
  }

  return null;
}

function extraerConteoSalvedadesDesdeDetalles(
  detalles: Record<string, unknown> | undefined,
  fallback: ConteoSalvedadesState,
): ConteoSalvedadesState {
  if (!detalles) return fallback;

  const totales =
    typeof detalles.pendientes_totales === 'number'
      ? detalles.pendientes_totales
      : fallback.totales;
  const noSolventadas =
    typeof detalles.no_solventadas === 'number'
      ? detalles.no_solventadas
      : fallback.noSolventadas;
  const parcialmenteSolventadas =
    typeof detalles.parcialmente_solventadas === 'number'
      ? detalles.parcialmente_solventadas
      : fallback.parcialmenteSolventadas;

  return {
    totales,
    noSolventadas,
    parcialmenteSolventadas,
  };
}

function aplicarDictamenEnVistaRaw(
  vistaRaw: VistaSupervisionResponseDto,
  respuesta: DictamenDevolucionResponseDto | DictamenAutorizacionResponseDto,
): VistaSupervisionResponseDto {
  const autorizadaConPendientes =
    'autorizada_con_pendientes' in respuesta
      ? respuesta.autorizada_con_pendientes
      : false;

  const etiquetaHistorial =
    respuesta.estado_dictamen === 'APROBADA'
      ? autorizadaConPendientes
        ? `Aprobado con Salvedades (V${respuesta.version})`
        : `Aprobado y Concluido (V${respuesta.version})`
      : respuesta.tipo === 'REVISION'
        ? `Devuelto con Recomendaciones (V${respuesta.version})`
        : `Devuelto con Observaciones (V${respuesta.version})`;

  const tieneObservaciones = respuesta.observaciones.length > 0;

  const historialActualizado = vistaRaw.historial_versiones.map((item) =>
    item.id === respuesta.entrega_id
      ? {
          ...item,
          estado_operativo: respuesta.estado_nuevo,
          estado_dictamen: respuesta.estado_dictamen,
          etiqueta: etiquetaHistorial,
          fecha: respuesta.fecha_dictamen,
          tiene_observaciones: tieneObservaciones,
          autorizada_con_pendientes: autorizadaConPendientes,
        }
      : item,
  );

  const maxSecuencia = respuesta.observaciones.reduce(
    (max, obs) => Math.max(max, obs.numero_secuencia),
    0,
  );

  return {
    ...vistaRaw,
    meta_cabecera: {
      ...vistaRaw.meta_cabecera,
      estado_actual: respuesta.estado_nuevo,
      permite_dictamen: false,
    },
    entrega_actual: vistaRaw.entrega_actual
      ? {
          ...vistaRaw.entrega_actual,
          estado_dictamen: respuesta.estado_dictamen,
          fecha_dictamen: respuesta.fecha_dictamen,
          comentario_dictamen: respuesta.comentario_dictamen,
          autorizada_con_pendientes: autorizadaConPendientes,
          dictaminado_por: respuesta.dictaminado_por,
        }
      : null,
    observaciones_para_evaluar: respuesta.observaciones,
    siguiente_numero_secuencia: Math.max(
      vistaRaw.siguiente_numero_secuencia,
      maxSecuencia + 1,
    ),
    resumen_observaciones: respuesta.resumen_observaciones,
    historial_versiones: historialActualizado,
  };
}

const ESTADO_INICIAL = {
  subActividadId: null as string | null,
  vistaRaw: null as VistaSupervisionResponseDto | null,
  observacionesArrastradas: [] as ObservacionArrastradaDraft[],
  nuevasObservaciones: [] as NuevaObservacionDraft[],
  comentarioDictamen: '',
  modalSalvedadesAbierto: false,
  justificacionSalvedades: '',
  conteoSalvedadesModal: {
    totales: 0,
    noSolventadas: 0,
    parcialmenteSolventadas: 0,
  } as ConteoSalvedadesState,
  errorModalSalvedades: null as string | null,
  versionHistoricaSeleccionadaId: null as string | null,
  versionHistoricaDetalleRaw: null as VersionDetalleContratoDto | null,
  estaCargandoVersionHistorica: false,
  estaCargando: false,
  estaEnviandoDictamen: false,
  evidenciaPreviewCargandoId: null as string | null,
  evidenciaDescargandoId: null as string | null,
  errorCarga: null as string | null,
  esAccesoDenegado: false,
  errorValidacion: null as string | null,
  mensajeAvisoGlobal: null as string | null,
};

// ==========================================
// 3. CREACIÓN DEL STORE ZUSTAND 5
// ==========================================

export const useSupervisionStore = create<SupervisionSubActividadState>((set, get) => ({
  ...ESTADO_INICIAL,

  cargarVista: async (subActividadId, options) => {
    set({
      subActividadId,
      estaCargando: true,
      errorCarga: null,
      esAccesoDenegado: false,
      errorValidacion: null,
      errorModalSalvedades: null,
      modalSalvedadesAbierto: false,
      versionHistoricaSeleccionadaId: null,
      versionHistoricaDetalleRaw: null,
    });

    try {
      const data = await subactividadesSupervisionService.getVistaSupervision(
        subActividadId,
        options,
      );

      set({
        vistaRaw: data,
        observacionesArrastradas: mapearArrastradasDesdeVista(
          data.observaciones_para_evaluar,
        ),
        nuevasObservaciones: [],
        comentarioDictamen: '',
        justificacionSalvedades: '',
        estaCargando: false,
      });
    } catch (error) {
      const err = extraerErrorApi(error);
      const es403 =
        err.statusCode === 403 ||
        err.violationCode === 'ACCESO_DENEGADO' ||
        err.violationCode === 'ROL INVALIDO';

      set({
        vistaRaw: null,
        estaCargando: false,
        esAccesoDenegado: es403,
        errorCarga: err.message,
      });
    }
  },

  cambiarEstadoArrastrada: (numeroSecuencia, estado) => {
    set((state) => ({
      errorValidacion: null,
      observacionesArrastradas: state.observacionesArrastradas.map((item) => {
        if (item.numero_secuencia !== numeroSecuencia) return item;
        return {
          ...item,
          estado_solvencia: estado,
          version_solventada:
            estado === 'SOLVENTADA' ? item.version_solventada : null,
        };
      }),
    }));
  },

  reabrirObservacion: (numeroSecuencia, nuevoEstado = 'NO_SOLVENTADA') => {
    set((state) => ({
      errorValidacion: null,
      observacionesArrastradas: state.observacionesArrastradas.map((item) => {
        if (item.numero_secuencia !== numeroSecuencia) return item;
        return {
          ...item,
          estado_solvencia: nuevoEstado,
          version_solventada: null,
          fue_reabierta: true,
        };
      }),
    }));
  },

  reabrirObservacionSolventada: (numeroSecuencia, nuevoEstado = 'NO_SOLVENTADA') => {
    get().reabrirObservacion(numeroSecuencia, nuevoEstado);
  },

  actualizarTexto: (numeroSecuencia, descripcion) => {
    set((state) => ({
      errorValidacion: null,
      observacionesArrastradas: state.observacionesArrastradas.map((item) =>
        item.numero_secuencia === numeroSecuencia
          ? { ...item, descripcion }
          : item,
      ),
    }));
  },

  agregarNueva: () => {
    const tempId = `nueva-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    set((state) => ({
      errorValidacion: null,
      nuevasObservaciones: [
        ...state.nuevasObservaciones,
        {
          tempId,
          descripcion: '',
          estado_solvencia: 'NO_SOLVENTADA',
        },
      ],
    }));
  },

  cambiarEstadoNueva: (tempId, estado) => {
    set((state) => ({
      errorValidacion: null,
      nuevasObservaciones: state.nuevasObservaciones.map((item) =>
        item.tempId === tempId ? { ...item, estado_solvencia: estado } : item,
      ),
    }));
  },

  actualizarTextoNueva: (tempId, descripcion) => {
    set((state) => ({
      errorValidacion: null,
      nuevasObservaciones: state.nuevasObservaciones.map((item) =>
        item.tempId === tempId ? { ...item, descripcion } : item,
      ),
    }));
  },

  eliminarNueva: (tempId) => {
    set((state) => ({
      errorValidacion: null,
      nuevasObservaciones: state.nuevasObservaciones.filter(
        (item) => item.tempId !== tempId,
      ),
    }));
  },

  setComentarioDictamen: (texto) => {
    set({ comentarioDictamen: texto });
  },

  setJustificacionSalvedades: (texto) => {
    set({
      justificacionSalvedades: texto,
      errorModalSalvedades: null,
    });
  },

  cerrarModalSalvedades: () => {
    set({
      modalSalvedadesAbierto: false,
      errorModalSalvedades: null,
    });
  },

  enviarDevolucion: async (options) => {
    const {
      subActividadId,
      vistaRaw,
      observacionesArrastradas,
      nuevasObservaciones,
      comentarioDictamen,
    } = get();

    if (!subActividadId || !vistaRaw || !vistaRaw.entrega_actual) {
      set({
        errorValidacion: 'No existe una entrega activa disponible para devolver.',
      });
      return false;
    }

    const errorTexto = validarDescripciones(
      observacionesArrastradas,
      nuevasObservaciones,
    );
    if (errorTexto) {
      set({ errorValidacion: errorTexto });
      return false;
    }

    const conteoAbiertas = contarHallazgosAbiertos(
      observacionesArrastradas,
      nuevasObservaciones,
    );
    if (conteoAbiertas.totales < 1) {
      const etiqueta =
        vistaRaw.meta_cabecera.tipo === 'REVISION'
          ? 'recomendación'
          : 'observación';
      set({
        errorValidacion: `Para devolver la subactividad debe existir al menos 1 ${etiqueta} en estado No Solventada o Parcialmente Solventada.`,
      });
      return false;
    }

    const payload: DictaminarDevolucionRequestDto = {
      entrega_id: vistaRaw.entrega_actual.entrega_id,
      comentario_dictamen: comentarioDictamen.trim() || null,
      observaciones_arrastradas: observacionesArrastradas.map((item) => ({
        numero_secuencia: item.numero_secuencia,
        descripcion: item.descripcion.trim(),
        estado_solvencia: item.estado_solvencia,
      })),
      nuevas_observaciones: nuevasObservaciones.map((item) => ({
        descripcion: item.descripcion.trim(),
        estado_solvencia: item.estado_solvencia,
      })),
    };

    set({
      estaEnviandoDictamen: true,
      errorValidacion: null,
      mensajeAvisoGlobal: null,
    });

    try {
      const respuesta = await subactividadesSupervisionService.devolverSubActividad(
        subActividadId,
        payload,
        options,
      );

      const vistaActualizada = aplicarDictamenEnVistaRaw(vistaRaw, respuesta);
      set({
        vistaRaw: vistaActualizada,
        observacionesArrastradas: mapearArrastradasDesdeVista(
          respuesta.observaciones,
        ),
        nuevasObservaciones: [],
        comentarioDictamen: '',
        estaEnviandoDictamen: false,
        mensajeAvisoGlobal: respuesta.mensaje,
      });
      return true;
    } catch (error) {
      const err = extraerErrorApi(error);

      if (
        err.statusCode === 409 &&
        err.violationCode === 'CONFLICTO_CONCURRENCIA'
      ) {
        set({
          estaEnviandoDictamen: false,
          mensajeAvisoGlobal:
            'Esta entrega ya fue dictaminada previamente. Actualizando la vista en modo solo lectura.',
        });
        await get().cargarVista(subActividadId);
        return false;
      }

      if (
        err.statusCode === 403 ||
        err.violationCode === 'ACCESO_DENEGADO' ||
        err.violationCode === 'ROL INVALIDO'
      ) {
        set({
          estaEnviandoDictamen: false,
          esAccesoDenegado: true,
          errorCarga: err.message,
        });
        return false;
      }

      set({
        estaEnviandoDictamen: false,
        errorValidacion: err.message,
      });
      return false;
    }
  },

  enviarAutorizacion: async (options) => {
    const {
      subActividadId,
      vistaRaw,
      observacionesArrastradas,
      nuevasObservaciones,
      comentarioDictamen,
      justificacionSalvedades,
    } = get();

    if (!subActividadId || !vistaRaw || !vistaRaw.entrega_actual) {
      set({
        errorValidacion: 'No existe una entrega activa disponible para autorizar.',
      });
      return false;
    }

    const errorTexto = validarDescripciones(
      observacionesArrastradas,
      nuevasObservaciones,
    );
    if (errorTexto) {
      set({ errorValidacion: errorTexto });
      return false;
    }

    const conteoAbiertas = contarHallazgosAbiertos(
      observacionesArrastradas,
      nuevasObservaciones,
    );

    // Salvaguarda preventiva en UI: si hay hallazgos abiertos, abrir modal de salvedades antes de llamar al backend
    // (a menos que explícitamente se pase un header `prefer` para probar el 409 directo contra Prism)
    if (conteoAbiertas.totales > 0 && !options?.prefer) {
      set({
        modalSalvedadesAbierto: true,
        conteoSalvedadesModal: conteoAbiertas,
        justificacionSalvedades:
          justificacionSalvedades.trim().length > 0
            ? justificacionSalvedades
            : comentarioDictamen,
        errorModalSalvedades: null,
        errorValidacion: null,
      });
      return false;
    }

    const payload: DictaminarAutorizacionRequestDto = {
      entrega_id: vistaRaw.entrega_actual.entrega_id,
      forzar_autorizacion_con_pendientes: false,
      comentario_dictamen: comentarioDictamen.trim() || null,
      observaciones_arrastradas: observacionesArrastradas.map((item) => ({
        numero_secuencia: item.numero_secuencia,
        descripcion: item.descripcion.trim(),
        estado_solvencia: item.estado_solvencia,
      })),
      nuevas_observaciones: nuevasObservaciones.map((item) => ({
        descripcion: item.descripcion.trim(),
        estado_solvencia: item.estado_solvencia,
      })),
    };

    set({
      estaEnviandoDictamen: true,
      errorValidacion: null,
      mensajeAvisoGlobal: null,
    });

    try {
      const respuesta = await subactividadesSupervisionService.autorizarSubActividad(
        subActividadId,
        payload,
        options,
      );

      const vistaActualizada = aplicarDictamenEnVistaRaw(vistaRaw, respuesta);
      set({
        vistaRaw: vistaActualizada,
        observacionesArrastradas: mapearArrastradasDesdeVista(
          respuesta.observaciones,
        ),
        nuevasObservaciones: [],
        comentarioDictamen: '',
        justificacionSalvedades: '',
        modalSalvedadesAbierto: false,
        estaEnviandoDictamen: false,
        mensajeAvisoGlobal: respuesta.mensaje,
      });
      return true;
    } catch (error) {
      const err = extraerErrorApi(error);

      if (
        err.statusCode === 409 &&
        err.violationCode === 'CONFIRMACION_SALVEDADES_REQUERIDA'
      ) {
        const conteo = extraerConteoSalvedadesDesdeDetalles(
          err.detalles,
          conteoAbiertas,
        );
        set({
          estaEnviandoDictamen: false,
          modalSalvedadesAbierto: true,
          conteoSalvedadesModal: conteo,
          justificacionSalvedades:
            justificacionSalvedades.trim().length > 0
              ? justificacionSalvedades
              : comentarioDictamen,
          errorModalSalvedades: null,
        });
        return false;
      }

      if (
        err.statusCode === 409 &&
        err.violationCode === 'CONFLICTO_CONCURRENCIA'
      ) {
        set({
          estaEnviandoDictamen: false,
          modalSalvedadesAbierto: false,
          mensajeAvisoGlobal:
            'Esta entrega ya fue dictaminada previamente. Actualizando la vista en modo solo lectura.',
        });
        await get().cargarVista(subActividadId);
        return false;
      }

      if (
        err.statusCode === 403 ||
        err.violationCode === 'ACCESO_DENEGADO' ||
        err.violationCode === 'ROL INVALIDO'
      ) {
        set({
          estaEnviandoDictamen: false,
          esAccesoDenegado: true,
          errorCarga: err.message,
        });
        return false;
      }

      set({
        estaEnviandoDictamen: false,
        errorValidacion: err.message,
      });
      return false;
    }
  },

  confirmarAutorizacionConSalvedades: async (options) => {
    const {
      subActividadId,
      vistaRaw,
      observacionesArrastradas,
      nuevasObservaciones,
      justificacionSalvedades,
    } = get();

    if (!subActividadId || !vistaRaw || !vistaRaw.entrega_actual) {
      set({
        errorModalSalvedades: 'No existe una entrega activa disponible para autorizar.',
      });
      return false;
    }

    const justificacionLimpia = justificacionSalvedades.trim();
    if (justificacionLimpia.length < MIN_CARACTERES_SALVEDADES) {
      set({
        errorModalSalvedades: `La justificación institucional debe tener al menos ${MIN_CARACTERES_SALVEDADES} caracteres.`,
      });
      return false;
    }

    const errorTexto = validarDescripciones(
      observacionesArrastradas,
      nuevasObservaciones,
    );
    if (errorTexto) {
      set({ errorModalSalvedades: errorTexto });
      return false;
    }

    const payload: DictaminarAutorizacionRequestDto = {
      entrega_id: vistaRaw.entrega_actual.entrega_id,
      forzar_autorizacion_con_pendientes: true,
      comentario_dictamen: justificacionLimpia,
      observaciones_arrastradas: observacionesArrastradas.map((item) => ({
        numero_secuencia: item.numero_secuencia,
        descripcion: item.descripcion.trim(),
        estado_solvencia: item.estado_solvencia,
      })),
      nuevas_observaciones: nuevasObservaciones.map((item) => ({
        descripcion: item.descripcion.trim(),
        estado_solvencia: item.estado_solvencia,
      })),
    };

    set({
      estaEnviandoDictamen: true,
      errorModalSalvedades: null,
      mensajeAvisoGlobal: null,
    });

    try {
      const respuesta = await subactividadesSupervisionService.autorizarSubActividad(
        subActividadId,
        payload,
        options,
      );

      const vistaActualizada = aplicarDictamenEnVistaRaw(vistaRaw, respuesta);
      set({
        vistaRaw: vistaActualizada,
        observacionesArrastradas: mapearArrastradasDesdeVista(
          respuesta.observaciones,
        ),
        nuevasObservaciones: [],
        comentarioDictamen: '',
        justificacionSalvedades: '',
        modalSalvedadesAbierto: false,
        errorModalSalvedades: null,
        estaEnviandoDictamen: false,
        mensajeAvisoGlobal: respuesta.mensaje,
      });
      return true;
    } catch (error) {
      const err = extraerErrorApi(error);

      if (
        err.statusCode === 409 &&
        err.violationCode === 'CONFLICTO_CONCURRENCIA'
      ) {
        set({
          estaEnviandoDictamen: false,
          modalSalvedadesAbierto: false,
          mensajeAvisoGlobal:
            'Esta entrega ya fue dictaminada previamente. Actualizando la vista en modo solo lectura.',
        });
        await get().cargarVista(subActividadId);
        return false;
      }

      if (
        err.statusCode === 403 ||
        err.violationCode === 'ACCESO_DENEGADO' ||
        err.violationCode === 'ROL INVALIDO'
      ) {
        set({
          estaEnviandoDictamen: false,
          modalSalvedadesAbierto: false,
          esAccesoDenegado: true,
          errorCarga: err.message,
        });
        return false;
      }

      set({
        estaEnviandoDictamen: false,
        errorModalSalvedades: err.message,
      });
      return false;
    }
  },

  abrirEvidencia: async (archivoId, modo, versionIdOverride) => {
    const { subActividadId, vistaRaw, versionHistoricaSeleccionadaId } = get();
    const versionId =
      versionIdOverride ??
      versionHistoricaSeleccionadaId ??
      vistaRaw?.entrega_actual?.entrega_id;

    if (!subActividadId || !versionId) return;

    // Para previsualización inline, abrir la pestaña sincrónicamente evita bloqueos de pop-up
    const ventanaPreview =
      modo === 'inline' && typeof window !== 'undefined'
        ? window.open('', '_blank', 'noopener,noreferrer')
        : null;

    set(
      modo === 'inline'
        ? { evidenciaPreviewCargandoId: archivoId, errorValidacion: null }
        : { evidenciaDescargandoId: archivoId, errorValidacion: null },
    );

    try {
      const resp = await subactividadesService.getLinkEvidencia(
        subActividadId,
        versionId,
        archivoId,
        modo,
      );

      if (typeof window !== 'undefined' && resp.url_descarga_efimera) {
        if (modo === 'inline') {
          if (ventanaPreview) {
            ventanaPreview.location.href = resp.url_descarga_efimera;
          } else {
            window.open(resp.url_descarga_efimera, '_blank', 'noopener,noreferrer');
          }
        } else {
          const enlace = document.createElement('a');
          enlace.href = resp.url_descarga_efimera;
          enlace.target = '_blank';
          enlace.rel = 'noopener noreferrer';
          document.body.appendChild(enlace);
          enlace.click();
          document.body.removeChild(enlace);
        }
      }
    } catch (error) {
      if (ventanaPreview) ventanaPreview.close();
      const err = extraerErrorApi(error);
      if (err.statusCode === 403 || err.violationCode === 'ACCESO_DENEGADO') {
        set({
          mensajeAvisoGlobal:
            'Acceso denegado (403): No tienes jurisdicción para consultar evidencias de este centro universitario.',
        });
      } else {
        set({
          mensajeAvisoGlobal: err.message,
        });
      }
    } finally {
      set(
        modo === 'inline'
          ? { evidenciaPreviewCargandoId: null }
          : { evidenciaDescargandoId: null },
      );
    }
  },

  seleccionarVersionHistorica: async (versionId) => {
    const { subActividadId, vistaRaw } = get();
    if (!subActividadId || !vistaRaw) return;

    const nodo = vistaRaw.historial_versiones.find((item) => item.id === versionId);
    if (nodo?.es_version_actual) {
      get().volverAVersionActual();
      return;
    }

    set({
      versionHistoricaSeleccionadaId: versionId,
      estaCargandoVersionHistorica: true,
    });

    try {
      const detalle = await subactividadesService.obtenerDetalleVersionHistorica(
        subActividadId,
        versionId,
      );
      set({
        versionHistoricaDetalleRaw: detalle as unknown as VersionDetalleContratoDto,
        estaCargandoVersionHistorica: false,
      });
    } catch (error) {
      const err = extraerErrorApi(error);
      set({
        estaCargandoVersionHistorica: false,
        versionHistoricaSeleccionadaId: null,
        versionHistoricaDetalleRaw: null,
        mensajeAvisoGlobal: err.message,
      });
    }
  },

  volverAVersionActual: () => {
    set({
      versionHistoricaSeleccionadaId: null,
      versionHistoricaDetalleRaw: null,
      estaCargandoVersionHistorica: false,
    });
  },

  limpiarAvisoGlobal: () => {
    set({ mensajeAvisoGlobal: null });
  },

  reset: () => {
    set({ ...ESTADO_INICIAL });
  },
}));

/** Alias de consistencia con el resto de stores de subactividades */
export const useSubActividadSupervisionStore = useSupervisionStore;
