// frontend/src/store/personal.store.ts
// Store Zustand 5 para la Gestión de Personal y Centros (/jefa/usuarios — US_09, US_10, US_12).
// Patrón React 19 + Zustand 5: exclusivamente estado serializable y acciones estables
// (cero computed getters; las proyecciones y filtros viven en `use-gestion-personal.ts` vía useMemo).

import { create } from 'zustand';
import { extraerErrorApi } from '@/services/api';
import { adaptarUsuarioInhabilitadoDesdeDetalles409 } from '@/services/personal.adapter';
import { personalService } from '@/services/personal.service';
import { registrarLimpiadorStoreOperativo } from '@/store/auth.store';
import type {
  HistorialAdscripcionItemDto,
  InvitacionItemDto,
  PersonalResumenResponseDto,
} from '@/types/personal-api';
import type {
  ErrorInvitarUsuarioUI,
  InvitacionPendienteUI,
  ModoAsignacionCentroUI,
  PestanaGestionPersonalUI,
  RolPersonalOperativoUI,
  TipoConfirmacionAccionPersonalUI,
  ToastPersonalUI,
  TonoToastPersonalUI,
  UsuarioInhabilitadoUI,
  UsuarioObjetivoModalUI,
} from '@/types/personal-contratos';

export interface ConfirmacionPersonalActiva {
  tipo: TipoConfirmacionAccionPersonalUI;
  objetivoId: string;
  titulo: string;
  descripcion: string;
  etiquetaBotonConfirmar: string;
  correoReferencia?: string;
}

interface PersonalState {
  // --- Estado crudo de API ---
  resumenRaw: PersonalResumenResponseDto | null;
  invitacionesRaw: InvitacionItemDto[];

  // --- Navegación y feedback ---
  pestanaActiva: PestanaGestionPersonalUI;
  busqueda: string;
  toast: ToastPersonalUI | null;

  // --- Banderas de carga y error global ---
  estaCargando: boolean;
  errorCarga: string | null;
  esAccesoDenegado: boolean;
  invitacionEnProcesoId: string | null;
  estaEjecutandoAccion: boolean;

  // --- Modal 1: Asignar / Trasladar Centro ---
  modalAsignarAbierto: boolean;
  modoAsignacion: ModoAsignacionCentroUI;
  rolAsignacion: RolPersonalOperativoUI;
  centroFijoId: string | null;
  usuarioFijo: UsuarioObjetivoModalUI | null;
  errorModalAsignar: string | null;

  // --- Modal 2: Invitar Usuario ---
  modalInvitarAbierto: boolean;
  rolInvitarInicial: RolPersonalOperativoUI;
  centroInvitarInicialId: string | null;
  errorModalInvitar: ErrorInvitarUsuarioUI | null;

  // --- Modal 3: Gestionar Plantel ---
  modalPlantelCentroId: string | null;

  // --- Modal 4: Intercambio Bienal A <-> B ---
  modalIntercambioAbierto: boolean;
  contralorAInicialId: string | null;
  errorModalIntercambio: string | null;

  // --- Modal 5: Inhabilitar Usuario ---
  usuarioInhabilitar: UsuarioObjetivoModalUI | null;
  errorModalInhabilitar: string | null;

  // --- Modal 6: Reactivar Usuario ---
  usuarioReactivar: UsuarioInhabilitadoUI | null;
  errorModalReactivar: string | null;

  // --- Modal 7: Historial de Adscripciones (carga lazy) ---
  modalHistorialAbierto: boolean;
  historialUsuarioId: string | null;
  historialUsuarioNombre: string;
  historialUsuarioCorreo: string;
  historialRaw: HistorialAdscripcionItemDto[];
  estaCargandoHistorial: boolean;
  errorHistorial: string | null;

  // --- Modal 8: Confirmación de Acción Sensible ---
  confirmacionActiva: ConfirmacionPersonalActiva | null;
  errorConfirmacion: string | null;

  // --- Acciones de carga y UI ---
  cargarPanel: (silencioso?: boolean) => Promise<void>;
  setPestanaActiva: (pestana: PestanaGestionPersonalUI) => void;
  setBusqueda: (busqueda: string) => void;
  limpiarBusqueda: () => void;
  mostrarToast: (mensaje: string, tono?: TonoToastPersonalUI) => void;
  cerrarToast: () => void;
  cerrarTodosLosModales: () => void;

  // --- Apertura / cierre de modales ---
  abrirModalInvitar: (
    rol?: RolPersonalOperativoUI,
    centroId?: string | null,
  ) => void;
  cerrarModalInvitar: () => void;

  abrirModalAsignarPorCentro: (
    rol: RolPersonalOperativoUI,
    centroId: string,
  ) => void;
  abrirModalAsignarPorUsuario: (usuario: UsuarioObjetivoModalUI) => void;
  cerrarModalAsignar: () => void;

  abrirModalPlantel: (centroId: string) => void;
  cerrarModalPlantel: () => void;

  abrirModalIntercambio: (contralorAId?: string | null) => void;
  cerrarModalIntercambio: () => void;

  abrirModalInhabilitar: (usuario: UsuarioObjetivoModalUI) => void;
  cerrarModalInhabilitar: () => void;

  abrirModalReactivar: (usuario: UsuarioInhabilitadoUI) => void;
  cerrarModalReactivar: () => void;

  abrirHistorialUsuario: (
    usuarioId: string,
    nombre: string,
    correo: string,
  ) => Promise<void>;
  cerrarModalHistorial: () => void;

  solicitarConfirmacionRecuperacion: (
    usuarioId: string,
    nombre: string,
    correo: string,
  ) => void;
  solicitarConfirmacionRevocarInvitacion: (
    invitacion: InvitacionPendienteUI,
  ) => void;
  solicitarConfirmacionDejarSinCentro: (
    usuarioId: string,
    nombre: string,
    centroClave: string,
  ) => void;
  cerrarModalConfirmacion: () => void;

  // --- Mutaciones contra /api/v1/personal/* ---
  crearInvitacion: (datos: {
    nombreCompleto: string;
    correo: string;
    rol: RolPersonalOperativoUI;
    centroId: string | null;
  }) => Promise<boolean>;
  reenviarInvitacion: (invitacionId: string) => Promise<boolean>;
  cambiarCentroUsuario: (datos: {
    usuarioId: string;
    centroId: string | null;
    motivo?: string;
  }) => Promise<boolean>;
  intercambiarContralores: (datos: {
    contralorAUsuarioId: string;
    contralorBUsuarioId: string;
    motivo?: string;
  }) => Promise<boolean>;
  inhabilitarUsuario: (datos: {
    usuarioId: string;
    motivoBaja: string;
  }) => Promise<boolean>;
  reactivarUsuario: (datos: {
    usuarioId: string;
    centroId: string | null;
    motivo?: string;
  }) => Promise<boolean>;
  ejecutarConfirmacionActiva: () => Promise<boolean>;

  reset: () => void;
}

const MODALES_CERRADOS = {
  modalAsignarAbierto: false,
  modoAsignacion: 'centro-fijo' as ModoAsignacionCentroUI,
  rolAsignacion: 'CONTRALOR' as RolPersonalOperativoUI,
  centroFijoId: null as string | null,
  usuarioFijo: null as UsuarioObjetivoModalUI | null,
  errorModalAsignar: null as string | null,

  modalInvitarAbierto: false,
  rolInvitarInicial: 'CONTRALOR' as RolPersonalOperativoUI,
  centroInvitarInicialId: null as string | null,
  errorModalInvitar: null as ErrorInvitarUsuarioUI | null,

  modalPlantelCentroId: null as string | null,

  modalIntercambioAbierto: false,
  contralorAInicialId: null as string | null,
  errorModalIntercambio: null as string | null,

  usuarioInhabilitar: null as UsuarioObjetivoModalUI | null,
  errorModalInhabilitar: null as string | null,

  usuarioReactivar: null as UsuarioInhabilitadoUI | null,
  errorModalReactivar: null as string | null,

  modalHistorialAbierto: false,
  historialUsuarioId: null as string | null,
  historialUsuarioNombre: '',
  historialUsuarioCorreo: '',
  historialRaw: [] as HistorialAdscripcionItemDto[],
  estaCargandoHistorial: false,
  errorHistorial: null as string | null,

  confirmacionActiva: null as ConfirmacionPersonalActiva | null,
  errorConfirmacion: null as string | null,
};

const ESTADO_INICIAL_PERSONAL = {
  resumenRaw: null as PersonalResumenResponseDto | null,
  invitacionesRaw: [] as InvitacionItemDto[],
  pestanaActiva: 'centros' as PestanaGestionPersonalUI,
  busqueda: '',
  toast: null as ToastPersonalUI | null,
  estaCargando: false,
  errorCarga: null as string | null,
  esAccesoDenegado: false,
  invitacionEnProcesoId: null as string | null,
  estaEjecutandoAccion: false,
  ...MODALES_CERRADOS,
};

export const usePersonalStore = create<PersonalState>((set, get) => ({
  ...ESTADO_INICIAL_PERSONAL,

  cargarPanel: async (silencioso = false) => {
    if (!silencioso) {
      set({
        estaCargando: true,
        errorCarga: null,
        esAccesoDenegado: false,
      });
    }

    try {
      const [resumen, invitacionesResp] = await Promise.all([
        personalService.obtenerResumen(),
        personalService.listarInvitaciones('PENDIENTE'),
      ]);

      set({
        resumenRaw: resumen,
        invitacionesRaw: invitacionesResp.data,
        estaCargando: false,
        errorCarga: null,
        esAccesoDenegado: false,
      });
    } catch (error: unknown) {
      const err = extraerErrorApi(error);
      const es403 =
        err.statusCode === 403 ||
        err.violationCode === 'ACCESO_DENEGADO' ||
        err.violationCode === 'ROL_INVALIDO';

      set({
        estaCargando: false,
        esAccesoDenegado: es403,
        errorCarga: err.message,
      });
    }
  },

  setPestanaActiva: (pestana) => set({ pestanaActiva: pestana }),
  setBusqueda: (busqueda) => set({ busqueda }),
  limpiarBusqueda: () => set({ busqueda: '' }),
  mostrarToast: (mensaje, tono = 'emerald') =>
    set({ toast: { mensaje, tono } }),
  cerrarToast: () => set({ toast: null }),
  cerrarTodosLosModales: () => set({ ...MODALES_CERRADOS }),

  // --- Modales ---

  abrirModalInvitar: (rol = 'CONTRALOR', centroId = null) =>
    set({
      ...MODALES_CERRADOS,
      modalInvitarAbierto: true,
      rolInvitarInicial: rol,
      centroInvitarInicialId: centroId,
    }),

  cerrarModalInvitar: () =>
    set({
      modalInvitarAbierto: false,
      errorModalInvitar: null,
    }),

  abrirModalAsignarPorCentro: (rol, centroId) =>
    set({
      ...MODALES_CERRADOS,
      modalAsignarAbierto: true,
      modoAsignacion: 'centro-fijo',
      rolAsignacion: rol,
      centroFijoId: centroId,
      usuarioFijo: null,
    }),

  abrirModalAsignarPorUsuario: (usuario) =>
    set({
      ...MODALES_CERRADOS,
      modalAsignarAbierto: true,
      modoAsignacion: 'usuario-fijo',
      rolAsignacion: usuario.rol,
      centroFijoId: null,
      usuarioFijo: usuario,
    }),

  cerrarModalAsignar: () =>
    set({
      modalAsignarAbierto: false,
      errorModalAsignar: null,
    }),

  abrirModalPlantel: (centroId) =>
    set({
      ...MODALES_CERRADOS,
      modalPlantelCentroId: centroId,
    }),

  cerrarModalPlantel: () => set({ modalPlantelCentroId: null }),

  abrirModalIntercambio: (contralorAId = null) =>
    set({
      ...MODALES_CERRADOS,
      modalIntercambioAbierto: true,
      contralorAInicialId: contralorAId,
    }),

  cerrarModalIntercambio: () =>
    set({
      modalIntercambioAbierto: false,
      errorModalIntercambio: null,
    }),

  abrirModalInhabilitar: (usuario) =>
    set({
      ...MODALES_CERRADOS,
      usuarioInhabilitar: usuario,
    }),

  cerrarModalInhabilitar: () =>
    set({
      usuarioInhabilitar: null,
      errorModalInhabilitar: null,
    }),

  abrirModalReactivar: (usuario) =>
    set({
      ...MODALES_CERRADOS,
      usuarioReactivar: usuario,
    }),

  cerrarModalReactivar: () =>
    set({
      usuarioReactivar: null,
      errorModalReactivar: null,
    }),

  abrirHistorialUsuario: async (usuarioId, nombre, correo) => {
    set({
      ...MODALES_CERRADOS,
      modalHistorialAbierto: true,
      historialUsuarioId: usuarioId,
      historialUsuarioNombre: nombre,
      historialUsuarioCorreo: correo,
      historialRaw: [],
      estaCargandoHistorial: true,
      errorHistorial: null,
    });

    try {
      const respuesta = await personalService.obtenerHistorialCentros(usuarioId);
      // Protección contra race condition si el usuario cerró o cambió de modal
      if (get().historialUsuarioId !== usuarioId) return;

      set({
        historialUsuarioNombre: respuesta.usuario.nombre_completo || nombre,
        historialRaw: respuesta.historial,
        estaCargandoHistorial: false,
      });
    } catch (error: unknown) {
      if (get().historialUsuarioId !== usuarioId) return;
      const err = extraerErrorApi(error);
      set({
        estaCargandoHistorial: false,
        errorHistorial: err.message,
      });
    }
  },

  cerrarModalHistorial: () =>
    set({
      modalHistorialAbierto: false,
      historialUsuarioId: null,
      historialRaw: [],
      estaCargandoHistorial: false,
      errorHistorial: null,
    }),

  solicitarConfirmacionRecuperacion: (usuarioId, nombre, correo) =>
    set({
      ...MODALES_CERRADOS,
      confirmacionActiva: {
        tipo: 'recuperacion',
        objetivoId: usuarioId,
        titulo: 'Enviar enlace de recuperación',
        descripcion: `Se enviará un enlace seguro de un solo uso (válido por 30 minutos) al correo ${correo} para que ${nombre} defina una nueva contraseña. Cualquier enlace previo quedará invalidado.`,
        etiquetaBotonConfirmar: 'Enviar enlace',
        correoReferencia: correo,
      },
    }),

  solicitarConfirmacionRevocarInvitacion: (invitacion) =>
    set({
      ...MODALES_CERRADOS,
      confirmacionActiva: {
        tipo: 'revocar',
        objetivoId: invitacion.id,
        titulo: 'Revocar invitación pendiente',
        descripcion: `¿Seguro que deseas revocar la invitación enviada a ${invitacion.nombreCompleto} (${invitacion.correo})? El enlace dejará de funcionar de inmediato.`,
        etiquetaBotonConfirmar: 'Revocar invitación',
        correoReferencia: invitacion.correo,
      },
    }),

  solicitarConfirmacionDejarSinCentro: (usuarioId, nombre, centroClave) =>
    set({
      ...MODALES_CERRADOS,
      confirmacionActiva: {
        tipo: 'sin_centro',
        objetivoId: usuarioId,
        titulo: 'Dejar usuario sin centro asignado',
        descripcion: `${nombre} perderá visibilidad inmediata sobre ${centroClave} (que pasará a estado Vacante) y verá la pantalla de transición hasta ser asignado a otro plantel. Sus entregas e historial permanecerán intactos.`,
        etiquetaBotonConfirmar: 'Confirmar desasignación',
      },
    }),

  cerrarModalConfirmacion: () =>
    set({
      confirmacionActiva: null,
      errorConfirmacion: null,
    }),

  // --- Mutaciones con recarga automática de resumen + invitaciones ---

  crearInvitacion: async (datos) => {
    set({ estaEjecutandoAccion: true, errorModalInvitar: null });
    const correoNormalizado = datos.correo.trim().toLowerCase();

    try {
      await personalService.crearInvitacion({
        nombre_completo: datos.nombreCompleto.trim(),
        correo: correoNormalizado,
        rol: datos.rol,
        centro_id: datos.centroId,
      });

      set({
        estaEjecutandoAccion: false,
        modalInvitarAbierto: false,
        errorModalInvitar: null,
        toast: {
          mensaje: `Invitación enviada a ${correoNormalizado}. Vigencia: 72 horas.`,
          tono: 'emerald',
        },
      });

      await get().cargarPanel(true);
      return true;
    } catch (error: unknown) {
      const err = extraerErrorApi(error);
      let errorModal: ErrorInvitarUsuarioUI;

      if (err.violationCode === 'USUARIO_EXISTENTE_INACTIVO') {
        errorModal = {
          tipo: 'usuario_inactivo',
          mensaje: err.message,
          usuarioInactivo: adaptarUsuarioInhabilitadoDesdeDetalles409(
            err.detalles,
            correoNormalizado,
          ),
        };
      } else if (err.violationCode === 'INVITACION_PENDIENTE_EXISTENTE') {
        errorModal = {
          tipo: 'invitacion_pendiente',
          mensaje: err.message,
        };
      } else if (err.violationCode === 'CORREO_YA_REGISTRADO') {
        errorModal = {
          tipo: 'correo_registrado',
          mensaje: err.message,
        };
      } else if (err.violationCode === 'CENTRO_CON_CONTRALOR_ACTIVO') {
        errorModal = {
          tipo: 'centro_ocupado',
          mensaje: err.message,
        };
      } else if (err.violationCode === 'DOMINIO_CORREO_NO_PERMITIDO') {
        errorModal = {
          tipo: 'dominio_no_permitido',
          mensaje: err.message,
        };
      } else {
        errorModal = {
          tipo: 'general',
          mensaje: err.message,
        };
      }

      set({
        estaEjecutandoAccion: false,
        errorModalInvitar: errorModal,
      });
      return false;
    }
  },

  reenviarInvitacion: async (invitacionId) => {
    set({ invitacionEnProcesoId: invitacionId });
    try {
      const invitacion = await personalService.reenviarInvitacion(invitacionId);
      set({
        invitacionEnProcesoId: null,
        toast: {
          mensaje: `Invitación reenviada a ${invitacion.correo}. El enlace anterior fue invalidado y la vigencia se reinició a 72 horas.`,
          tono: 'emerald',
        },
      });
      await get().cargarPanel(true);
      return true;
    } catch (error: unknown) {
      const err = extraerErrorApi(error);
      set({
        invitacionEnProcesoId: null,
        toast: {
          mensaje: err.message,
          tono: 'red',
        },
      });
      return false;
    }
  },

  cambiarCentroUsuario: async (datos) => {
    set({ estaEjecutandoAccion: true, errorModalAsignar: null });
    try {
      const resp = await personalService.cambiarCentroUsuario(datos.usuarioId, {
        centro_id: datos.centroId,
        motivo: datos.motivo?.trim() || null,
      });

      set({
        estaEjecutandoAccion: false,
        modalAsignarAbierto: false,
        errorModalAsignar: null,
        toast: {
          mensaje:
            resp.mensaje ||
            'Adscripción actualizada con efecto inmediato. Se registró el movimiento en el historial.',
          tono: 'emerald',
        },
      });

      await get().cargarPanel(true);
      return true;
    } catch (error: unknown) {
      const err = extraerErrorApi(error);
      set({
        estaEjecutandoAccion: false,
        errorModalAsignar: err.message,
      });
      return false;
    }
  },

  intercambiarContralores: async (datos) => {
    if (datos.contralorAUsuarioId === datos.contralorBUsuarioId) {
      set({
        errorModalIntercambio:
          'Debes seleccionar dos contralores distintos para realizar el intercambio.',
      });
      return false;
    }

    set({ estaEjecutandoAccion: true, errorModalIntercambio: null });
    try {
      const resp = await personalService.intercambiarContralores({
        contralor_a_usuario_id: datos.contralorAUsuarioId,
        contralor_b_usuario_id: datos.contralorBUsuarioId,
        motivo: datos.motivo?.trim() || null,
      });

      set({
        estaEjecutandoAccion: false,
        modalIntercambioAbierto: false,
        errorModalIntercambio: null,
        toast: {
          mensaje:
            resp.mensaje ||
            'Intercambio A ↔ B ejecutado de forma atómica. Las sesiones activas fueron actualizadas.',
          tono: 'emerald',
        },
      });

      await get().cargarPanel(true);
      return true;
    } catch (error: unknown) {
      const err = extraerErrorApi(error);
      set({
        estaEjecutandoAccion: false,
        errorModalIntercambio: err.message,
      });
      return false;
    }
  },

  inhabilitarUsuario: async (datos) => {
    const motivoLimpio = datos.motivoBaja.trim();
    if (motivoLimpio.length < 10) {
      set({
        errorModalInhabilitar:
          'El motivo institucional de baja debe tener al menos 10 caracteres.',
      });
      return false;
    }

    set({ estaEjecutandoAccion: true, errorModalInhabilitar: null });
    try {
      const resp = await personalService.inhabilitarUsuario(datos.usuarioId, {
        motivo_baja: motivoLimpio,
      });

      set({
        estaEjecutandoAccion: false,
        usuarioInhabilitar: null,
        errorModalInhabilitar: null,
        toast: {
          mensaje:
            resp.mensaje ||
            'Cuenta inhabilitada. Sesiones revocadas e historial operativo preservado.',
          tono: 'amber',
        },
      });

      await get().cargarPanel(true);
      return true;
    } catch (error: unknown) {
      const err = extraerErrorApi(error);
      set({
        estaEjecutandoAccion: false,
        errorModalInhabilitar: err.message,
      });
      return false;
    }
  },

  reactivarUsuario: async (datos) => {
    set({ estaEjecutandoAccion: true, errorModalReactivar: null });
    try {
      const resp = await personalService.reactivarUsuario(datos.usuarioId, {
        centro_id: datos.centroId,
        motivo: datos.motivo?.trim() || null,
      });

      set({
        estaEjecutandoAccion: false,
        usuarioReactivar: null,
        errorModalReactivar: null,
        toast: {
          mensaje:
            resp.mensaje ||
            'Cuenta reactivada correctamente conservando todo su historial previo.',
          tono: 'emerald',
        },
      });

      await get().cargarPanel(true);
      return true;
    } catch (error: unknown) {
      const err = extraerErrorApi(error);
      set({
        estaEjecutandoAccion: false,
        errorModalReactivar: err.message,
      });
      return false;
    }
  },

  ejecutarConfirmacionActiva: async () => {
    const conf = get().confirmacionActiva;
    if (!conf) return false;

    set({ estaEjecutandoAccion: true, errorConfirmacion: null });

    try {
      let mensajeToast = 'Operación completada correctamente.';
      let tonoToast: TonoToastPersonalUI = 'emerald';

      if (conf.tipo === 'recuperacion') {
        const resp = await personalService.enviarRecuperacion(conf.objetivoId);
        mensajeToast = resp.mensaje;
        tonoToast = 'indigo';
      } else if (conf.tipo === 'revocar') {
        const resp = await personalService.revocarInvitacion(conf.objetivoId);
        mensajeToast = resp.mensaje;
        tonoToast = 'amber';
      } else if (conf.tipo === 'sin_centro') {
        const resp = await personalService.cambiarCentroUsuario(
          conf.objetivoId,
          { centro_id: null },
        );
        mensajeToast = resp.mensaje;
        tonoToast = 'amber';
      }

      set({
        estaEjecutandoAccion: false,
        confirmacionActiva: null,
        errorConfirmacion: null,
        toast: { mensaje: mensajeToast, tono: tonoToast },
      });

      await get().cargarPanel(true);
      return true;
    } catch (error: unknown) {
      const err = extraerErrorApi(error);
      set({
        estaEjecutandoAccion: false,
        errorConfirmacion: err.message,
      });
      return false;
    }
  },

  reset: () => set({ ...ESTADO_INICIAL_PERSONAL }),
}));

// Registra limpieza automática al cerrar sesión o expirar por 401 (sin fuga de datos entre cuentas)
registrarLimpiadorStoreOperativo(() => {
  usePersonalStore.getState().reset();
});
