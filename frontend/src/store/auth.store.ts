// frontend/src/store/auth.store.ts
// Store Zustand 5 de sesión real (cookies HttpOnly).
// Patrón React 19 + Zustand 5: solo estado serializable y acciones estables (cero computed getters).

import { create } from 'zustand';
import {
  extraerErrorApi,
  registrarManejadorSesionExpirada,
  registrarManejadorSesionRefrescada,
  registrarManejadorSinCentroAsignado,
  type ApiErrorNormalizado,
  type MotivoSesionExpirada,
} from '@/services/api';
import {
  adaptarUsuarioSesionUI,
  authService,
  requierePantallaSinCentro,
} from '@/services/auth.service';
import { useActividadesStore } from '@/store/actividades.store';
import { useDashboardStore } from '@/store/dashboard.store';
import { useLayoutStore } from '@/store/layout.store';
import { usePersonalStore } from '@/store/personal.store';
import { usePoaSupervisionStore } from '@/store/poa-supervision.store';
import { usePoaStore } from '@/store/poa.store';
import { useSubActividadEntregaStore } from '@/store/subactividades-entrega.store';
import { useSupervisionStore } from '@/store/subactividades-supervision.store';
import type {
  AuthLoginRequestDto,
  CambiarPasswordRequestDto,
  UsuarioSesionDto,
} from '@/types/auth-api';
import type { UsuarioSesionUI } from '@/types/auth-contratos';

export type EstadoHidratacionAuth =
  | 'idle'
  | 'cargando'
  | 'autenticado'
  | 'no_autenticado';

export type ResultadoLogin =
  | { ok: true; usuario: UsuarioSesionUI }
  | { ok: false; error: ApiErrorNormalizado };

export type ResultadoCambiarPassword =
  | { ok: true; mensaje: string }
  | { ok: false; error: ApiErrorNormalizado };

type LimpiadorStoreOperativo = () => void;

const limpiadoresOperativos = new Set<LimpiadorStoreOperativo>();

export function registrarLimpiadorStoreOperativo(
  limpiador: LimpiadorStoreOperativo,
): () => void {
  limpiadoresOperativos.add(limpiador);
  return () => {
    limpiadoresOperativos.delete(limpiador);
  };
}

function limpiarTodosLosStoresOperativos(): void {
  usePoaStore.getState().reset();
  usePoaSupervisionStore.getState().reset();
  useDashboardStore.getState().reset();
  useActividadesStore.getState().reset();
  useSubActividadEntregaStore.getState().reset();
  useSupervisionStore.getState().reset();
  usePersonalStore.getState().reset();
  for (const limpiar of limpiadoresOperativos) {
    limpiar();
  }
}

let hidratacionEnCurso: Promise<UsuarioSesionUI | null> | null = null;

interface AuthState {
  usuario: UsuarioSesionUI | null;
  estadoHidratacion: EstadoHidratacionAuth;
  estaAutenticando: boolean;
  estaCerrandoSesion: boolean;
  estaCambiandoPassword: boolean;
  errorAuth: ApiErrorNormalizado | null;
  modalCambiarPasswordAbierto: boolean;
  modalLogoutGlobalAbierto: boolean;
  toastSeguridad: string | null;

  hidratarSesion: (forzar?: boolean) => Promise<UsuarioSesionUI | null>;
  iniciarSesion: (credenciales: AuthLoginRequestDto) => Promise<ResultadoLogin>;
  establecerSesionDirecta: (usuarioDto: UsuarioSesionDto) => UsuarioSesionUI;
  cerrarSesion: () => Promise<void>;
  cerrarTodasLasSesiones: () => Promise<void>;
  cambiarPassword: (
    payload: CambiarPasswordRequestDto,
  ) => Promise<ResultadoCambiarPassword>;
  resetearEstadoGlobal: () => void;

  abrirModalCambiarPassword: () => void;
  cerrarModalCambiarPassword: () => void;
  abrirModalLogoutGlobal: () => void;
  cerrarModalLogoutGlobal: () => void;
  limpiarToastSeguridad: () => void;
}

const RUTAS_PUBLICAS_AUTH = [
  '/login',
  '/recuperar-password',
  '/restablecer-password',
  '/invitacion',
];

function esRutaPublicaAuth(pathname: string): boolean {
  return RUTAS_PUBLICAS_AUTH.some(
    (ruta) => pathname === ruta || pathname.startsWith(`${ruta}/`),
  );
}

export const useAuthStore = create<AuthState>((set, get) => ({
  usuario: null,
  estadoHidratacion: 'idle',
  estaAutenticando: false,
  estaCerrandoSesion: false,
  estaCambiandoPassword: false,
  errorAuth: null,
  modalCambiarPasswordAbierto: false,
  modalLogoutGlobalAbierto: false,
  toastSeguridad: null,

  hidratarSesion: async (forzar = false) => {
    const estado = get();
    if (!forzar && estado.estadoHidratacion === 'autenticado' && estado.usuario) {
      return estado.usuario;
    }

    if (hidratacionEnCurso && !forzar) {
      return hidratacionEnCurso;
    }

    set({ estadoHidratacion: 'cargando', errorAuth: null });

    const promesa = authService
      .obtenerSesionActual()
      .then((respuesta) => {
        const usuarioPrevio = get().usuario;
        const usuarioUI = adaptarUsuarioSesionUI(respuesta.usuario);

        if (
          usuarioPrevio &&
          (usuarioPrevio.id !== usuarioUI.id ||
            (usuarioPrevio.centro?.id ?? null) !== (usuarioUI.centro?.id ?? null))
        ) {
          limpiarTodosLosStoresOperativos();
        }

        useLayoutStore.getState().sincronizarDesdeAuth(usuarioUI);
        set({
          usuario: usuarioUI,
          estadoHidratacion: 'autenticado',
          errorAuth: null,
        });
        return usuarioUI;
      })
      .catch((error: unknown) => {
        const errorApi = extraerErrorApi(error);
        useLayoutStore.getState().sincronizarDesdeAuth(null);
        set({
          usuario: null,
          estadoHidratacion: 'no_autenticado',
          errorAuth: errorApi,
        });
        return null;
      })
      .finally(() => {
        hidratacionEnCurso = null;
      });

    hidratacionEnCurso = promesa;
    return promesa;
  },

  iniciarSesion: async (credenciales) => {
    set({ estaAutenticando: true, errorAuth: null });
    try {
      const respuesta = await authService.login({
        correo: credenciales.correo.trim().toLowerCase(),
        password: credenciales.password,
        recordar_dispositivo: Boolean(credenciales.recordar_dispositivo),
      });

      limpiarTodosLosStoresOperativos();
      const usuarioUI = adaptarUsuarioSesionUI(respuesta.usuario);
      useLayoutStore.getState().sincronizarDesdeAuth(usuarioUI);

      set({
        usuario: usuarioUI,
        estadoHidratacion: 'autenticado',
        estaAutenticando: false,
        errorAuth: null,
      });

      return { ok: true, usuario: usuarioUI };
    } catch (error: unknown) {
      const errorApi = extraerErrorApi(error);
      set({
        estaAutenticando: false,
        errorAuth: errorApi,
      });
      return { ok: false, error: errorApi };
    }
  },

  establecerSesionDirecta: (usuarioDto) => {
    const usuarioPrevio = get().usuario;
    const usuarioUI = adaptarUsuarioSesionUI(usuarioDto);

    if (
      usuarioPrevio &&
      (usuarioPrevio.id !== usuarioUI.id ||
        (usuarioPrevio.centro?.id ?? null) !== (usuarioUI.centro?.id ?? null))
    ) {
      limpiarTodosLosStoresOperativos();
    }

    useLayoutStore.getState().sincronizarDesdeAuth(usuarioUI);
    set({
      usuario: usuarioUI,
      estadoHidratacion: 'autenticado',
      errorAuth: null,
    });
    return usuarioUI;
  },

  cerrarSesion: async () => {
    set({ estaCerrandoSesion: true });
    try {
      await authService.logout();
    } catch {
      // Aunque el servidor responda 401 por sesión ya expirada, limpiamos siempre el estado local
    } finally {
      get().resetearEstadoGlobal();
      set({ estaCerrandoSesion: false });
    }
  },

  cerrarTodasLasSesiones: async () => {
    set({ estaCerrandoSesion: true });
    try {
      await authService.logoutAll();
    } catch {
      // Limpiamos estado local de forma determinista incluso si el token ya estaba revocado
    } finally {
      get().resetearEstadoGlobal();
      set({ estaCerrandoSesion: false });
    }
  },

  cambiarPassword: async (payload) => {
    set({ estaCambiandoPassword: true, errorAuth: null });
    try {
      const respuesta = await authService.cambiarPassword(payload);
      set({
        estaCambiandoPassword: false,
        modalCambiarPasswordAbierto: false,
        toastSeguridad: respuesta.mensaje,
      });
      return { ok: true, mensaje: respuesta.mensaje };
    } catch (error: unknown) {
      const errorApi = extraerErrorApi(error);
      set({
        estaCambiandoPassword: false,
        errorAuth: errorApi,
      });
      return { ok: false, error: errorApi };
    }
  },

  resetearEstadoGlobal: () => {
    hidratacionEnCurso = null;
    useLayoutStore.getState().resetearLayout();
    limpiarTodosLosStoresOperativos();
    set({
      usuario: null,
      estadoHidratacion: 'no_autenticado',
      estaAutenticando: false,
      estaCambiandoPassword: false,
      errorAuth: null,
      modalCambiarPasswordAbierto: false,
      modalLogoutGlobalAbierto: false,
      toastSeguridad: null,
    });
  },

  abrirModalCambiarPassword: () =>
    set({ modalCambiarPasswordAbierto: true, errorAuth: null }),
  cerrarModalCambiarPassword: () =>
    set({ modalCambiarPasswordAbierto: false, errorAuth: null }),
  abrirModalLogoutGlobal: () => set({ modalLogoutGlobalAbierto: true }),
  cerrarModalLogoutGlobal: () => set({ modalLogoutGlobalAbierto: false }),
  limpiarToastSeguridad: () => set({ toastSeguridad: null }),
}));

// 1. Cuando el refresh single-flight falla o la cuenta fue inhabilitada
registrarManejadorSesionExpirada((motivo: MotivoSesionExpirada) => {
  const estabaCerrandoIntencionalmente = useAuthStore.getState().estaCerrandoSesion;
  useAuthStore.getState().resetearEstadoGlobal();

  if (estabaCerrandoIntencionalmente) {
    return;
  }

  if (
    typeof window !== 'undefined' &&
    !esRutaPublicaAuth(window.location.pathname)
  ) {
    const reason = motivo === 'inactive' ? 'inactive' : 'session_expired';
    window.location.assign(`/login?reason=${reason}`);
  }
});

// 2. Cuando `POST /auth/refresh` renueva exitosamente la sesión (ej. tras rotación A <-> B o traslado)
registrarManejadorSesionRefrescada((usuarioDto: UsuarioSesionDto) => {
  const usuarioActualizado = useAuthStore
    .getState()
    .establecerSesionDirecta(usuarioDto);

  if (
    typeof window !== 'undefined' &&
    requierePantallaSinCentro(usuarioActualizado) &&
    !window.location.pathname.startsWith('/sin-centro') &&
    !esRutaPublicaAuth(window.location.pathname)
  ) {
    window.location.assign('/sin-centro?reason=no_center');
  }
});

// 3. Cuando un endpoint operativo responde `403 SIN_CENTRO_ASIGNADO` en vivo
registrarManejadorSinCentroAsignado(() => {
  const actual = useAuthStore.getState().usuario;
  limpiarTodosLosStoresOperativos();

  if (actual && actual.centro !== null) {
    const sinCentro: UsuarioSesionUI = { ...actual, centro: null };
    useLayoutStore.getState().sincronizarDesdeAuth(sinCentro);
    useAuthStore.setState({ usuario: sinCentro });
  }

  if (
    typeof window !== 'undefined' &&
    !window.location.pathname.startsWith('/sin-centro') &&
    !esRutaPublicaAuth(window.location.pathname)
  ) {
    window.location.assign('/sin-centro?reason=no_center');
  }
});
