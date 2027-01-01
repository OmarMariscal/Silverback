// frontend/src/hooks/use-gestion-personal.ts
// Hook conector oficial (Patrón React 19 + Zustand 5 — 05-arquitectura-frontend.md §4.1).
// Suscribe selectores atómicos sobre `usePersonalStore` y proyecta con `useMemo`
// todas las listas filtradas y props de los 8 modales hacia `FE-UI-04` y `FE-UI-05`.

import { useCallback, useEffect, useMemo } from 'react';
import {
  adaptarCentroPersonalUI,
  adaptarHistorialAdscripcionUI,
  adaptarInvitacionPendienteUI,
  adaptarKpisPersonalUI,
  adaptarUsuarioInhabilitadoUI,
  adaptarUsuarioSinCentroUI,
  construirOpcionesCentrosSelector,
  construirOpcionesContraloresIntercambio,
  construirOpcionesUsuariosAsignables,
  filtrarCentrosPorBusqueda,
  filtrarInvitacionesPorBusqueda,
  filtrarUsuariosInhabilitadosPorBusqueda,
  filtrarUsuariosSinCentroPorBusqueda,
} from '@/services/personal.adapter';
import { usePersonalStore } from '@/store/personal.store';
import type {
  ContenedorGestionPersonalProps,
  ModalAsignarCentroProps,
  ModalConfirmacionAccionProps,
  ModalGestionarPlantelProps,
  ModalHistorialAdscripcionesProps,
  ModalInhabilitarUsuarioProps,
  ModalIntercambioContraloresProps,
  ModalInvitarUsuarioProps,
  ModalReactivarUsuarioProps,
  RolPersonalOperativoUI,
  UsuarioInhabilitadoUI,
  UsuarioObjetivoModalUI,
} from '@/types/personal-contratos';

export function useGestionPersonal(): ContenedorGestionPersonalProps {
  // --- Selectores atómicos: estado serializable ---
  const resumenRaw = usePersonalStore((s) => s.resumenRaw);
  const invitacionesRaw = usePersonalStore((s) => s.invitacionesRaw);
  const pestanaActiva = usePersonalStore((s) => s.pestanaActiva);
  const busqueda = usePersonalStore((s) => s.busqueda);
  const toast = usePersonalStore((s) => s.toast);
  const estaCargando = usePersonalStore((s) => s.estaCargando);
  const errorCarga = usePersonalStore((s) => s.errorCarga);
  const esAccesoDenegado = usePersonalStore((s) => s.esAccesoDenegado);
  const invitacionEnProcesoId = usePersonalStore(
    (s) => s.invitacionEnProcesoId,
  );
  const estaEjecutandoAccion = usePersonalStore((s) => s.estaEjecutandoAccion);

  // Estado de modales
  const modalAsignarAbierto = usePersonalStore((s) => s.modalAsignarAbierto);
  const modoAsignacion = usePersonalStore((s) => s.modoAsignacion);
  const rolAsignacion = usePersonalStore((s) => s.rolAsignacion);
  const centroFijoId = usePersonalStore((s) => s.centroFijoId);
  const usuarioFijo = usePersonalStore((s) => s.usuarioFijo);
  const errorModalAsignar = usePersonalStore((s) => s.errorModalAsignar);

  const modalInvitarAbierto = usePersonalStore((s) => s.modalInvitarAbierto);
  const rolInvitarInicial = usePersonalStore((s) => s.rolInvitarInicial);
  const centroInvitarInicialId = usePersonalStore(
    (s) => s.centroInvitarInicialId,
  );
  const errorModalInvitar = usePersonalStore((s) => s.errorModalInvitar);

  const modalPlantelCentroId = usePersonalStore((s) => s.modalPlantelCentroId);

  const modalIntercambioAbierto = usePersonalStore(
    (s) => s.modalIntercambioAbierto,
  );
  const contralorAInicialId = usePersonalStore((s) => s.contralorAInicialId);
  const errorModalIntercambio = usePersonalStore(
    (s) => s.errorModalIntercambio,
  );

  const usuarioInhabilitar = usePersonalStore((s) => s.usuarioInhabilitar);
  const errorModalInhabilitar = usePersonalStore(
    (s) => s.errorModalInhabilitar,
  );

  const usuarioReactivar = usePersonalStore((s) => s.usuarioReactivar);
  const errorModalReactivar = usePersonalStore((s) => s.errorModalReactivar);

  const modalHistorialAbierto = usePersonalStore(
    (s) => s.modalHistorialAbierto,
  );
  const historialUsuarioNombre = usePersonalStore(
    (s) => s.historialUsuarioNombre,
  );
  const historialUsuarioCorreo = usePersonalStore(
    (s) => s.historialUsuarioCorreo,
  );
  const historialRaw = usePersonalStore((s) => s.historialRaw);
  const estaCargandoHistorial = usePersonalStore(
    (s) => s.estaCargandoHistorial,
  );
  const errorHistorial = usePersonalStore((s) => s.errorHistorial);

  const confirmacionActiva = usePersonalStore((s) => s.confirmacionActiva);
  const errorConfirmacion = usePersonalStore((s) => s.errorConfirmacion);

  // --- Selectores atómicos: acciones estables ---
  const cargarPanel = usePersonalStore((s) => s.cargarPanel);
  const setPestanaActiva = usePersonalStore((s) => s.setPestanaActiva);
  const setBusqueda = usePersonalStore((s) => s.setBusqueda);
  const limpiarBusqueda = usePersonalStore((s) => s.limpiarBusqueda);
  const cerrarToast = usePersonalStore((s) => s.cerrarToast);

  const abrirModalInvitar = usePersonalStore((s) => s.abrirModalInvitar);
  const cerrarModalInvitar = usePersonalStore((s) => s.cerrarModalInvitar);
  const abrirModalAsignarPorCentro = usePersonalStore(
    (s) => s.abrirModalAsignarPorCentro,
  );
  const abrirModalAsignarPorUsuario = usePersonalStore(
    (s) => s.abrirModalAsignarPorUsuario,
  );
  const cerrarModalAsignar = usePersonalStore((s) => s.cerrarModalAsignar);
  const abrirModalPlantel = usePersonalStore((s) => s.abrirModalPlantel);
  const cerrarModalPlantel = usePersonalStore((s) => s.cerrarModalPlantel);
  const abrirModalIntercambio = usePersonalStore(
    (s) => s.abrirModalIntercambio,
  );
  const cerrarModalIntercambio = usePersonalStore(
    (s) => s.cerrarModalIntercambio,
  );
  const abrirModalInhabilitar = usePersonalStore(
    (s) => s.abrirModalInhabilitar,
  );
  const cerrarModalInhabilitar = usePersonalStore(
    (s) => s.cerrarModalInhabilitar,
  );
  const abrirModalReactivar = usePersonalStore((s) => s.abrirModalReactivar);
  const cerrarModalReactivar = usePersonalStore((s) => s.cerrarModalReactivar);
  const abrirHistorialUsuario = usePersonalStore(
    (s) => s.abrirHistorialUsuario,
  );
  const cerrarModalHistorial = usePersonalStore((s) => s.cerrarModalHistorial);

  const solicitarConfirmacionRecuperacion = usePersonalStore(
    (s) => s.solicitarConfirmacionRecuperacion,
  );
  const solicitarConfirmacionRevocarInvitacion = usePersonalStore(
    (s) => s.solicitarConfirmacionRevocarInvitacion,
  );
  const solicitarConfirmacionDejarSinCentro = usePersonalStore(
    (s) => s.solicitarConfirmacionDejarSinCentro,
  );
  const cerrarModalConfirmacion = usePersonalStore(
    (s) => s.cerrarModalConfirmacion,
  );

  const crearInvitacion = usePersonalStore((s) => s.crearInvitacion);
  const reenviarInvitacion = usePersonalStore((s) => s.reenviarInvitacion);
  const cambiarCentroUsuario = usePersonalStore((s) => s.cambiarCentroUsuario);
  const intercambiarContralores = usePersonalStore(
    (s) => s.intercambiarContralores,
  );
  const inhabilitarUsuario = usePersonalStore((s) => s.inhabilitarUsuario);
  const reactivarUsuario = usePersonalStore((s) => s.reactivarUsuario);
  const ejecutarConfirmacionActiva = usePersonalStore(
    (s) => s.ejecutarConfirmacionActiva,
  );
  const reset = usePersonalStore((s) => s.reset);

  // Carga inicial al montar y limpieza al desmontar
  useEffect(() => {
    void cargarPanel();
    return () => {
      reset();
    };
  }, [cargarPanel, reset]);

  // --- Proyección memoizada DTO -> Contratos UI ---
  const kpis = useMemo(
    () => adaptarKpisPersonalUI(resumenRaw?.kpis),
    [resumenRaw],
  );

  const centros = useMemo(
    () => (resumenRaw ? resumenRaw.centros.map(adaptarCentroPersonalUI) : []),
    [resumenRaw],
  );

  const invitaciones = useMemo(
    () => invitacionesRaw.map(adaptarInvitacionPendienteUI),
    [invitacionesRaw],
  );

  const usuariosSinCentro = useMemo(
    () =>
      resumenRaw
        ? resumenRaw.usuarios_sin_centro.map(adaptarUsuarioSinCentroUI)
        : [],
    [resumenRaw],
  );

  const usuariosInhabilitados = useMemo(
    () =>
      resumenRaw
        ? resumenRaw.usuarios_inhabilitados.map(adaptarUsuarioInhabilitadoUI)
        : [],
    [resumenRaw],
  );

  // --- Búsqueda en vivo memoizada ---
  const centrosFiltrados = useMemo(
    () => filtrarCentrosPorBusqueda(centros, busqueda),
    [centros, busqueda],
  );

  const invitacionesFiltradas = useMemo(
    () => filtrarInvitacionesPorBusqueda(invitaciones, busqueda),
    [invitaciones, busqueda],
  );

  const usuariosSinCentroFiltrados = useMemo(
    () => filtrarUsuariosSinCentroPorBusqueda(usuariosSinCentro, busqueda),
    [usuariosSinCentro, busqueda],
  );

  const usuariosInhabilitadosFiltrados = useMemo(
    () =>
      filtrarUsuariosInhabilitadosPorBusqueda(usuariosInhabilitados, busqueda),
    [usuariosInhabilitados, busqueda],
  );

  // --- Opciones memoizadas para selectores de modales ---
  const opcionesCentros = useMemo(
    () => construirOpcionesCentrosSelector(centros),
    [centros],
  );

  const opcionesContraloresIntercambio = useMemo(
    () => construirOpcionesContraloresIntercambio(centros),
    [centros],
  );

  const centroFijoSeleccionado = useMemo(
    () =>
      centroFijoId ? (centros.find((c) => c.id === centroFijoId) ?? null) : null,
    [centros, centroFijoId],
  );

  const centroPlantelSeleccionado = useMemo(
    () =>
      modalPlantelCentroId
        ? (centros.find((c) => c.id === modalPlantelCentroId) ?? null)
        : null,
    [centros, modalPlantelCentroId],
  );

  const opcionesUsuariosAsignables = useMemo(
    () =>
      construirOpcionesUsuariosAsignables(
        centros,
        usuariosSinCentro,
        rolAsignacion,
        centroFijoId,
      ),
    [centros, usuariosSinCentro, rolAsignacion, centroFijoId],
  );

  const historialAdaptado = useMemo(
    () => historialRaw.map(adaptarHistorialAdscripcionUI),
    [historialRaw],
  );

  // --- Callbacks estables ---
  const onReintentarCarga = useCallback(async () => {
    await cargarPanel(false);
  }, [cargarPanel]);

  const onAbrirInvitarGlobal = useCallback(() => {
    abrirModalInvitar('CONTRALOR', null);
  }, [abrirModalInvitar]);

  const onAbrirInvitarEnCentro = useCallback(
    (rol: RolPersonalOperativoUI, centroId: string) => {
      abrirModalInvitar(rol, centroId);
    },
    [abrirModalInvitar],
  );

  const onAbrirIntercambioGlobal = useCallback(() => {
    abrirModalIntercambio(null);
  }, [abrirModalIntercambio]);

  const onAbrirIntercambioDesdeCentro = useCallback(
    (centroId: string) => {
      const centro = centros.find((c) => c.id === centroId);
      abrirModalIntercambio(centro?.contralorActual?.usuarioId ?? null);
    },
    [centros, abrirModalIntercambio],
  );

  const onAbrirHistorial = useCallback(
    (usuarioId: string, nombre: string, correo: string) => {
      void abrirHistorialUsuario(usuarioId, nombre, correo);
    },
    [abrirHistorialUsuario],
  );

  const onReenviarInvitacion = useCallback(
    async (invitacionId: string) => {
      await reenviarInvitacion(invitacionId);
    },
    [reenviarInvitacion],
  );

  const onIrAReactivarDesdeInvitar = useCallback(
    (usuario: UsuarioInhabilitadoUI) => {
      abrirModalReactivar(usuario);
    },
    [abrirModalReactivar],
  );

  const onAsignarContralorDesdePlantel = useCallback(
    (centroId: string) => {
      abrirModalAsignarPorCentro('CONTRALOR', centroId);
    },
    [abrirModalAsignarPorCentro],
  );

  const onInvitarContralorDesdePlantel = useCallback(
    (centroId: string) => {
      abrirModalInvitar('CONTRALOR', centroId);
    },
    [abrirModalInvitar],
  );

  const onAsignarAuditorDesdePlantel = useCallback(
    (centroId: string) => {
      abrirModalAsignarPorCentro('AUDITOR', centroId);
    },
    [abrirModalAsignarPorCentro],
  );

  const onInvitarAuditorDesdePlantel = useCallback(
    (centroId: string) => {
      abrirModalInvitar('AUDITOR', centroId);
    },
    [abrirModalInvitar],
  );

  const onTrasladarAuditorDesdePlantel = useCallback(
    (usuario: UsuarioObjetivoModalUI) => {
      abrirModalAsignarPorUsuario(usuario);
    },
    [abrirModalAsignarPorUsuario],
  );

  // --- Contratos de los 8 modales memoizados ---
  const modalAsignar = useMemo<ModalAsignarCentroProps>(
    () => ({
      estaAbierto: modalAsignarAbierto,
      modo: modoAsignacion,
      rolObjetivo: rolAsignacion,
      centroFijo: centroFijoSeleccionado,
      usuarioFijo,
      usuariosDisponibles: opcionesUsuariosAsignables,
      centrosDisponibles: opcionesCentros,
      estaEnviando: estaEjecutandoAccion,
      errorMensaje: errorModalAsignar,
      onCerrar: cerrarModalAsignar,
      onConfirmar: cambiarCentroUsuario,
    }),
    [
      modalAsignarAbierto,
      modoAsignacion,
      rolAsignacion,
      centroFijoSeleccionado,
      usuarioFijo,
      opcionesUsuariosAsignables,
      opcionesCentros,
      estaEjecutandoAccion,
      errorModalAsignar,
      cerrarModalAsignar,
      cambiarCentroUsuario,
    ],
  );

  const modalInvitar = useMemo<ModalInvitarUsuarioProps>(
    () => ({
      estaAbierto: modalInvitarAbierto,
      rolInicial: rolInvitarInicial,
      centroInicialId: centroInvitarInicialId,
      centrosDisponibles: opcionesCentros,
      estaEnviando: estaEjecutandoAccion,
      error: errorModalInvitar,
      onCerrar: cerrarModalInvitar,
      onIrAReactivar: onIrAReactivarDesdeInvitar,
      onConfirmar: crearInvitacion,
    }),
    [
      modalInvitarAbierto,
      rolInvitarInicial,
      centroInvitarInicialId,
      opcionesCentros,
      estaEjecutandoAccion,
      errorModalInvitar,
      cerrarModalInvitar,
      onIrAReactivarDesdeInvitar,
      crearInvitacion,
    ],
  );

  const modalPlantel = useMemo<ModalGestionarPlantelProps>(
    () => ({
      estaAbierto: centroPlantelSeleccionado !== null,
      centro: centroPlantelSeleccionado,
      onCerrar: cerrarModalPlantel,
      onVerHistorial: onAbrirHistorial,
      onDejarContralorSinCentro: solicitarConfirmacionDejarSinCentro,
      onInhabilitarUsuario: abrirModalInhabilitar,
      onAsignarContralorExistente: onAsignarContralorDesdePlantel,
      onInvitarContralor: onInvitarContralorDesdePlantel,
      onAsignarAuditorExistente: onAsignarAuditorDesdePlantel,
      onInvitarAuditor: onInvitarAuditorDesdePlantel,
      onTrasladarAuditor: onTrasladarAuditorDesdePlantel,
    }),
    [
      centroPlantelSeleccionado,
      cerrarModalPlantel,
      onAbrirHistorial,
      solicitarConfirmacionDejarSinCentro,
      abrirModalInhabilitar,
      onAsignarContralorDesdePlantel,
      onInvitarContralorDesdePlantel,
      onAsignarAuditorDesdePlantel,
      onInvitarAuditorDesdePlantel,
      onTrasladarAuditorDesdePlantel,
    ],
  );

  const modalIntercambio = useMemo<ModalIntercambioContraloresProps>(
    () => ({
      estaAbierto: modalIntercambioAbierto,
      opcionesContralores: opcionesContraloresIntercambio,
      contralorAInicialId,
      estaEnviando: estaEjecutandoAccion,
      errorMensaje: errorModalIntercambio,
      onCerrar: cerrarModalIntercambio,
      onConfirmar: intercambiarContralores,
    }),
    [
      modalIntercambioAbierto,
      opcionesContraloresIntercambio,
      contralorAInicialId,
      estaEjecutandoAccion,
      errorModalIntercambio,
      cerrarModalIntercambio,
      intercambiarContralores,
    ],
  );

  const modalInhabilitar = useMemo<ModalInhabilitarUsuarioProps>(
    () => ({
      estaAbierto: usuarioInhabilitar !== null,
      usuario: usuarioInhabilitar,
      minCaracteresMotivo: 10,
      estaEnviando: estaEjecutandoAccion,
      errorMensaje: errorModalInhabilitar,
      onCerrar: cerrarModalInhabilitar,
      onConfirmar: inhabilitarUsuario,
    }),
    [
      usuarioInhabilitar,
      estaEjecutandoAccion,
      errorModalInhabilitar,
      cerrarModalInhabilitar,
      inhabilitarUsuario,
    ],
  );

  const modalReactivar = useMemo<ModalReactivarUsuarioProps>(
    () => ({
      estaAbierto: usuarioReactivar !== null,
      usuario: usuarioReactivar,
      centrosDisponibles: opcionesCentros,
      estaEnviando: estaEjecutandoAccion,
      errorMensaje: errorModalReactivar,
      onCerrar: cerrarModalReactivar,
      onConfirmar: reactivarUsuario,
    }),
    [
      usuarioReactivar,
      opcionesCentros,
      estaEjecutandoAccion,
      errorModalReactivar,
      cerrarModalReactivar,
      reactivarUsuario,
    ],
  );

  const modalHistorial = useMemo<ModalHistorialAdscripcionesProps>(
    () => ({
      estaAbierto: modalHistorialAbierto,
      usuarioNombre: historialUsuarioNombre,
      usuarioCorreo: historialUsuarioCorreo,
      estaCargando: estaCargandoHistorial,
      errorMensaje: errorHistorial,
      historial: historialAdaptado,
      onCerrar: cerrarModalHistorial,
    }),
    [
      modalHistorialAbierto,
      historialUsuarioNombre,
      historialUsuarioCorreo,
      estaCargandoHistorial,
      errorHistorial,
      historialAdaptado,
      cerrarModalHistorial,
    ],
  );

  const modalConfirmacion = useMemo<ModalConfirmacionAccionProps>(
    () => ({
      estaAbierto: confirmacionActiva !== null,
      tipo: confirmacionActiva?.tipo ?? 'recuperacion',
      titulo: confirmacionActiva?.titulo ?? '',
      descripcion: confirmacionActiva?.descripcion ?? '',
      etiquetaBotonConfirmar:
        confirmacionActiva?.etiquetaBotonConfirmar ?? 'Confirmar',
      estaEjecutando: estaEjecutandoAccion,
      errorMensaje: errorConfirmacion,
      onCancelar: cerrarModalConfirmacion,
      onConfirmar: ejecutarConfirmacionActiva,
    }),
    [
      confirmacionActiva,
      estaEjecutandoAccion,
      errorConfirmacion,
      cerrarModalConfirmacion,
      ejecutarConfirmacionActiva,
    ],
  );

  return useMemo<ContenedorGestionPersonalProps>(
    () => ({
      estaCargando,
      errorCarga,
      esAccesoDenegado,
      kpis,
      pestanaActiva,
      busqueda,
      toast,
      centrosFiltrados,
      invitacionesFiltradas,
      usuariosSinCentroFiltrados,
      usuariosInhabilitadosFiltrados,
      invitacionEnProcesoId,
      onCambiarPestana: setPestanaActiva,
      onCambiarBusqueda: setBusqueda,
      onLimpiarBusqueda: limpiarBusqueda,
      onCerrarToast: cerrarToast,
      onReintentarCarga,
      onAbrirInvitarGlobal,
      onAbrirIntercambioGlobal,
      onAbrirIntercambioDesdeCentro,
      onAbrirGestionarPlantel: abrirModalPlantel,
      onAbrirAsignarPorCentro: abrirModalAsignarPorCentro,
      onAbrirAsignarPorUsuario: abrirModalAsignarPorUsuario,
      onAbrirInvitarEnCentro,
      onAbrirInhabilitar: abrirModalInhabilitar,
      onAbrirReactivar: abrirModalReactivar,
      onAbrirHistorial,
      onSolicitarRecuperacion: solicitarConfirmacionRecuperacion,
      onReenviarInvitacion,
      onSolicitarRevocarInvitacion: solicitarConfirmacionRevocarInvitacion,
      modalAsignar,
      modalInvitar,
      modalPlantel,
      modalIntercambio,
      modalInhabilitar,
      modalReactivar,
      modalHistorial,
      modalConfirmacion,
    }),
    [
      estaCargando,
      errorCarga,
      esAccesoDenegado,
      kpis,
      pestanaActiva,
      busqueda,
      toast,
      centrosFiltrados,
      invitacionesFiltradas,
      usuariosSinCentroFiltrados,
      usuariosInhabilitadosFiltrados,
      invitacionEnProcesoId,
      setPestanaActiva,
      setBusqueda,
      limpiarBusqueda,
      cerrarToast,
      onReintentarCarga,
      onAbrirInvitarGlobal,
      onAbrirIntercambioGlobal,
      onAbrirIntercambioDesdeCentro,
      abrirModalPlantel,
      abrirModalAsignarPorCentro,
      abrirModalAsignarPorUsuario,
      onAbrirInvitarEnCentro,
      abrirModalInhabilitar,
      abrirModalReactivar,
      onAbrirHistorial,
      solicitarConfirmacionRecuperacion,
      onReenviarInvitacion,
      solicitarConfirmacionRevocarInvitacion,
      modalAsignar,
      modalInvitar,
      modalPlantel,
      modalIntercambio,
      modalInhabilitar,
      modalReactivar,
      modalHistorial,
      modalConfirmacion,
    ],
  );
}
