// frontend/src/hooks/use-supervision-subactividad.ts
// Hook conector oficial (Patrón React 19 + Zustand 5 — 05-arquitectura-frontend.md §4.1).
// Suscribe selectores atómicos del store y ejecuta los adapters puros dentro de useMemo
// para garantizar referencias estables y evitar bucles de renderizado.

import { useCallback, useEffect, useMemo } from 'react';
import {
  adaptarCabeceraSupervisionUI,
  adaptarHistorialSupervisionUI,
  adaptarInformacionPlantelUI,
  adaptarModalSalvedadesUI,
  adaptarPanelDictamenSupervisionUI,
  adaptarPanelEvidenciasSupervisionUI,
  adaptarVistaSoloLecturaSupervisionUI,
} from '@/services/subactividades-supervision.adapter';
import { useSupervisionStore } from '@/store/subactividades-supervision.store';
import type {
  EstadoSolvenciaEvaluacionApi,
  EstadoSolvenciaNuevaApi,
  LinkDescargaModoApi,
  VersionDetalleContratoDto,
} from '@/types/subactividades-supervision-api';
import type { SupervisionSubActividadViewModel } from '@/types/subactividades-supervision-contratos';

export interface UseSupervisionSubactividadResult {
  viewModel: SupervisionSubActividadViewModel;
  versionHistoricaDetalle: VersionDetalleContratoDto | null;
  estaCargandoVersionHistorica: boolean;
  recargar: () => Promise<void>;
  limpiarAvisoGlobal: () => void;
  abrirEvidenciaHistorica: (
    archivoId: string,
    modo: LinkDescargaModoApi,
  ) => Promise<void>;
}

export function useSupervisionSubactividad(
  subActividadId: string,
): UseSupervisionSubactividadResult {
  // --- Selectores atómicos (estado serializable) ---
  const vistaRaw = useSupervisionStore((s) => s.vistaRaw);
  const observacionesArrastradas = useSupervisionStore(
    (s) => s.observacionesArrastradas,
  );
  const nuevasObservaciones = useSupervisionStore((s) => s.nuevasObservaciones);
  const comentarioDictamen = useSupervisionStore((s) => s.comentarioDictamen);
  const modalSalvedadesAbierto = useSupervisionStore(
    (s) => s.modalSalvedadesAbierto,
  );
  const justificacionSalvedades = useSupervisionStore(
    (s) => s.justificacionSalvedades,
  );
  const conteoSalvedadesModal = useSupervisionStore(
    (s) => s.conteoSalvedadesModal,
  );
  const errorModalSalvedades = useSupervisionStore(
    (s) => s.errorModalSalvedades,
  );
  const versionHistoricaSeleccionadaId = useSupervisionStore(
    (s) => s.versionHistoricaSeleccionadaId,
  );
  const versionHistoricaDetalleRaw = useSupervisionStore(
    (s) => s.versionHistoricaDetalleRaw,
  );
  const estaCargandoVersionHistorica = useSupervisionStore(
    (s) => s.estaCargandoVersionHistorica,
  );
  const estaCargando = useSupervisionStore((s) => s.estaCargando);
  const estaEnviandoDictamen = useSupervisionStore(
    (s) => s.estaEnviandoDictamen,
  );
  const evidenciaPreviewCargandoId = useSupervisionStore(
    (s) => s.evidenciaPreviewCargandoId,
  );
  const evidenciaDescargandoId = useSupervisionStore(
    (s) => s.evidenciaDescargandoId,
  );
  const errorCarga = useSupervisionStore((s) => s.errorCarga);
  const esAccesoDenegado = useSupervisionStore((s) => s.esAccesoDenegado);
  const errorValidacion = useSupervisionStore((s) => s.errorValidacion);
  const mensajeAvisoGlobal = useSupervisionStore((s) => s.mensajeAvisoGlobal);

  // --- Selectores atómicos (acciones estables) ---
  const cargarVista = useSupervisionStore((s) => s.cargarVista);
  const cambiarEstadoArrastrada = useSupervisionStore(
    (s) => s.cambiarEstadoArrastrada,
  );
  const reabrirObservacion = useSupervisionStore((s) => s.reabrirObservacion);
  const actualizarTexto = useSupervisionStore((s) => s.actualizarTexto);
  const agregarNueva = useSupervisionStore((s) => s.agregarNueva);
  const cambiarEstadoNueva = useSupervisionStore((s) => s.cambiarEstadoNueva);
  const actualizarTextoNueva = useSupervisionStore(
    (s) => s.actualizarTextoNueva,
  );
  const eliminarNueva = useSupervisionStore((s) => s.eliminarNueva);
  const setComentarioDictamen = useSupervisionStore(
    (s) => s.setComentarioDictamen,
  );
  const setJustificacionSalvedades = useSupervisionStore(
    (s) => s.setJustificacionSalvedades,
  );
  const cerrarModalSalvedades = useSupervisionStore(
    (s) => s.cerrarModalSalvedades,
  );
  const enviarDevolucion = useSupervisionStore((s) => s.enviarDevolucion);
  const enviarAutorizacion = useSupervisionStore((s) => s.enviarAutorizacion);
  const confirmarAutorizacionConSalvedades = useSupervisionStore(
    (s) => s.confirmarAutorizacionConSalvedades,
  );
  const abrirEvidencia = useSupervisionStore((s) => s.abrirEvidencia);
  const seleccionarVersionHistorica = useSupervisionStore(
    (s) => s.seleccionarVersionHistorica,
  );
  const volverAVersionActual = useSupervisionStore(
    (s) => s.volverAVersionActual,
  );
  const limpiarAvisoGlobal = useSupervisionStore((s) => s.limpiarAvisoGlobal);
  const reset = useSupervisionStore((s) => s.reset);

  // --- Carga inicial y limpieza al desmontar ---
  useEffect(() => {
    if (subActividadId) {
      void cargarVista(subActividadId);
    }
    return () => {
      reset();
    };
  }, [subActividadId, cargarVista, reset]);

  // --- Callbacks estables para props de componentes FE-UI ---
  const recargar = useCallback(async () => {
    if (subActividadId) {
      await cargarVista(subActividadId);
    }
  }, [subActividadId, cargarVista]);

  const onPrevisualizarEvidencia = useCallback(
    (archivoId: string) => abrirEvidencia(archivoId, 'inline'),
    [abrirEvidencia],
  );

  const onDescargarEvidencia = useCallback(
    (archivoId: string) => abrirEvidencia(archivoId, 'attachment'),
    [abrirEvidencia],
  );

  const abrirEvidenciaHistorica = useCallback(
    (archivoId: string, modo: LinkDescargaModoApi) =>
      abrirEvidencia(archivoId, modo, versionHistoricaSeleccionadaId ?? undefined),
    [abrirEvidencia, versionHistoricaSeleccionadaId],
  );

  const onReabrirSolventada = useCallback(
    (numeroSecuencia: number) => reabrirObservacion(numeroSecuencia),
    [reabrirObservacion],
  );

  const onCambiarEstadoArrastrada = useCallback(
    (numeroSecuencia: number, estado: EstadoSolvenciaEvaluacionApi) =>
      cambiarEstadoArrastrada(numeroSecuencia, estado),
    [cambiarEstadoArrastrada],
  );

  const onActualizarTextoArrastrada = useCallback(
    (numeroSecuencia: number, descripcion: string) =>
      actualizarTexto(numeroSecuencia, descripcion),
    [actualizarTexto],
  );

  const onCambiarEstadoNueva = useCallback(
    (tempId: string, estado: EstadoSolvenciaNuevaApi) =>
      cambiarEstadoNueva(tempId, estado),
    [cambiarEstadoNueva],
  );

  const onDevolver = useCallback(async () => {
    await enviarDevolucion();
  }, [enviarDevolucion]);

  const onAutorizar = useCallback(async () => {
    await enviarAutorizacion();
  }, [enviarAutorizacion]);

  const onConfirmarSalvedades = useCallback(async () => {
    await confirmarAutorizacionConSalvedades();
  }, [confirmarAutorizacionConSalvedades]);

  const onSeleccionarVersion = useCallback(
    (versionId: string) => {
      void seleccionarVersionHistorica(versionId);
    },
    [seleccionarVersionHistorica],
  );

  // --- Adaptación pura memoizada (DTO -> Contratos UI) ---
  const cabecera = useMemo(
    () => (vistaRaw ? adaptarCabeceraSupervisionUI(vistaRaw.meta_cabecera) : null),
    [vistaRaw],
  );

  const informacionPlantel = useMemo(
    () =>
      vistaRaw
        ? adaptarInformacionPlantelUI(vistaRaw.informacion_plantel)
        : null,
    [vistaRaw],
  );

  const panelEvidencias = useMemo(
    () =>
      vistaRaw
        ? adaptarPanelEvidenciasSupervisionUI(
            vistaRaw.entrega_actual,
            evidenciaPreviewCargandoId,
            evidenciaDescargandoId,
            {
              onPrevisualizar: onPrevisualizarEvidencia,
              onDescargar: onDescargarEvidencia,
            },
          )
        : null,
    [
      vistaRaw,
      evidenciaPreviewCargandoId,
      evidenciaDescargandoId,
      onPrevisualizarEvidencia,
      onDescargarEvidencia,
    ],
  );

  const panelDictamen = useMemo(
    () =>
      vistaRaw
        ? adaptarPanelDictamenSupervisionUI(
            vistaRaw,
            observacionesArrastradas,
            nuevasObservaciones,
            comentarioDictamen,
            estaEnviandoDictamen,
            errorValidacion,
            {
              onReabrirSolventada,
              onCambiarEstadoArrastrada,
              onActualizarTextoArrastrada,
              onAgregarNueva: agregarNueva,
              onCambiarEstadoNueva,
              onActualizarTextoNueva: actualizarTextoNueva,
              onEliminarNueva: eliminarNueva,
              onChangeComentarioDictamen: setComentarioDictamen,
              onDevolver,
              onAutorizar,
            },
          )
        : null,
    [
      vistaRaw,
      observacionesArrastradas,
      nuevasObservaciones,
      comentarioDictamen,
      estaEnviandoDictamen,
      errorValidacion,
      onReabrirSolventada,
      onCambiarEstadoArrastrada,
      onActualizarTextoArrastrada,
      agregarNueva,
      onCambiarEstadoNueva,
      actualizarTextoNueva,
      eliminarNueva,
      setComentarioDictamen,
      onDevolver,
      onAutorizar,
    ],
  );

  const vistaSoloLectura = useMemo(
    () => (vistaRaw ? adaptarVistaSoloLecturaSupervisionUI(vistaRaw) : null),
    [vistaRaw],
  );

  const modalSalvedades = useMemo(
    () =>
      adaptarModalSalvedadesUI(
        vistaRaw,
        observacionesArrastradas,
        nuevasObservaciones,
        {
          estaAbierto: modalSalvedadesAbierto,
          justificacion: justificacionSalvedades,
          conteo: conteoSalvedadesModal,
          estaConfirmando: estaEnviandoDictamen,
          errorEnvio: errorModalSalvedades,
        },
        {
          onChangeJustificacion: setJustificacionSalvedades,
          onCancelar: cerrarModalSalvedades,
          onConfirmar: onConfirmarSalvedades,
        },
      ),
    [
      vistaRaw,
      observacionesArrastradas,
      nuevasObservaciones,
      modalSalvedadesAbierto,
      justificacionSalvedades,
      conteoSalvedadesModal,
      estaEnviandoDictamen,
      errorModalSalvedades,
      setJustificacionSalvedades,
      cerrarModalSalvedades,
      onConfirmarSalvedades,
    ],
  );

  const historial = useMemo(
    () =>
      adaptarHistorialSupervisionUI(
        vistaRaw?.historial_versiones ?? [],
        versionHistoricaSeleccionadaId,
        onSeleccionarVersion,
        volverAVersionActual,
      ),
    [
      vistaRaw,
      versionHistoricaSeleccionadaId,
      onSeleccionarVersion,
      volverAVersionActual,
    ],
  );

  const viewModel = useMemo<SupervisionSubActividadViewModel>(
    () => ({
      subActividadId,
      estaCargando,
      errorCarga,
      esAccesoDenegado,
      mensajeAvisoGlobal,
      cabecera,
      informacionPlantel,
      panelEvidencias,
      panelDictamen,
      vistaSoloLectura,
      modalSalvedades,
      historial,
    }),
    [
      subActividadId,
      estaCargando,
      errorCarga,
      esAccesoDenegado,
      mensajeAvisoGlobal,
      cabecera,
      informacionPlantel,
      panelEvidencias,
      panelDictamen,
      vistaSoloLectura,
      modalSalvedades,
      historial,
    ],
  );

  return {
    viewModel,
    versionHistoricaDetalle: versionHistoricaDetalleRaw,
    estaCargandoVersionHistorica,
    recargar,
    limpiarAvisoGlobal,
    abrirEvidenciaHistorica,
  };
}
