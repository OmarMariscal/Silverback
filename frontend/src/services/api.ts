// frontend/src/services/api.ts
// Configuración central de Axios para comunicarse con el Backend NestJS (:3000) o Stoplight Prism (:4010).
// Opera exclusivamente con cookies HttpOnly (`withCredentials: true`), protección anti-CSRF
// (`X-Requested-With: Silverback`), refresco single-flight ante 401, intercepción de `403 SIN_CENTRO_ASIGNADO`
// y soporte Contract-First para Prism en dev.

import axios, { type InternalAxiosRequestConfig } from 'axios';
import type { AuthSessionResponseDto, UsuarioSesionDto } from '@/types/auth-api';

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api/v1';

/**
 * Indica si el frontend está ejecutando en modo Contract-First contra Stoplight Prism (:4010).
 * Nunca se activa fuera de `NODE_ENV === 'development'`.
 */
export function esModoMockPrism(): boolean {
  return (
    process.env.NODE_ENV === 'development' &&
    process.env.NEXT_PUBLIC_USE_MOCK_API === 'true'
  );
}

const METODOS_MUTACION = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

// Nota: `/auth/logout` y `/auth/logout-all` NO se excluyen de refresh automático para que,
// si el `sb_access_token` (15m) expiró pero el `sb_refresh_token` (7d/30d) sigue vigente,
// el cliente renueve una vez el access token y revoque formalmente la sesión en PostgreSQL.
const RUTAS_SIN_REFRESH_AUTOMATICO = [
  '/auth/login',
  '/auth/refresh',
  '/auth/cambiar-password',
  '/auth/recuperar-password',
  '/auth/restablecer-password',
  '/auth/invitaciones/',
];

const RUTAS_PUBLICAS_NAVEGADOR = [
  '/login',
  '/recuperar-password',
  '/restablecer-password',
  '/invitacion',
];

interface AxiosRequestConfigConReintento extends InternalAxiosRequestConfig {
  _yaReintentado?: boolean;
  _omitirRefresh?: boolean;
}

export type MotivoSesionExpirada = 'session_expired' | 'inactive';
export type ManejadorSesionExpirada = (motivo: MotivoSesionExpirada) => void;
export type ManejadorSesionRefrescada = (usuario: UsuarioSesionDto) => void;
export type ManejadorSinCentroAsignado = () => void;

let manejadorSesionExpirada: ManejadorSesionExpirada | null = null;
let manejadorSesionRefrescada: ManejadorSesionRefrescada | null = null;
let manejadorSinCentroAsignado: ManejadorSinCentroAsignado | null = null;
let refreshEnCurso: Promise<void> | null = null;

/**
 * Registra el callback global que limpia stores operativos y redirige a `/login?reason=session_expired`
 * cuando el refresh single-flight falla o la cuenta es inhabilitada.
 */
export function registrarManejadorSesionExpirada(
  handler: ManejadorSesionExpirada | null,
): void {
  manejadorSesionExpirada = handler;
}

/**
 * Registra el callback global que sincroniza `auth.store` y `layout.store` cuando `POST /auth/refresh`
 * renueva la sesión (ej. tras cambio inmediato de plantel o intercambio bienal A <-> B con `token_version++`).
 */
export function registrarManejadorSesionRefrescada(
  handler: ManejadorSesionRefrescada | null,
): void {
  manejadorSesionRefrescada = handler;
}

/**
 * Registra el callback global para redirigir a `/sin-centro?reason=no_center` cuando un endpoint
 * operativo responde `403 SIN_CENTRO_ASIGNADO` (desasignación en vivo).
 */
export function registrarManejadorSinCentroAsignado(
  handler: ManejadorSinCentroAsignado | null,
): void {
  manejadorSinCentroAsignado = handler;
}

function esRutaExcluidaDeRefresh(url?: string): boolean {
  if (!url) return false;
  return RUTAS_SIN_REFRESH_AUTOMATICO.some((ruta) => url.includes(ruta));
}

function esRutaPublicaNavegador(pathname: string): boolean {
  return RUTAS_PUBLICAS_NAVEGADOR.some(
    (ruta) => pathname === ruta || pathname.startsWith(`${ruta}/`),
  );
}

function obtenerHeaderPreferDev(): string | null {
  if (process.env.NODE_ENV !== 'development') return null;
  const preferStorage =
    typeof window !== 'undefined' ? window.localStorage.getItem('prism_prefer') : null;
  const preferEnv = process.env.NEXT_PUBLIC_PRISM_PREFER;
  return preferStorage || preferEnv || null;
}

function notificarSesionExpirada(motivo: MotivoSesionExpirada): void {
  if (manejadorSesionExpirada) {
    manejadorSesionExpirada(motivo);
    return;
  }

  if (
    typeof window !== 'undefined' &&
    !esRutaPublicaNavegador(window.location.pathname)
  ) {
    window.location.assign('/login?reason=session_expired');
  }
}

function notificarSinCentroAsignado(): void {
  if (manejadorSinCentroAsignado) {
    manejadorSinCentroAsignado();
    return;
  }

  if (
    typeof window !== 'undefined' &&
    !window.location.pathname.startsWith('/sin-centro')
  ) {
    window.location.assign('/sin-centro?reason=no_center');
  }
}

/**
 * Ejecuta un único `POST /auth/refresh` concurrente (cola single-flight).
 * Si varias peticiones reciben `401` al mismo tiempo, todas esperan la misma promesa.
 */
function ejecutarRefreshSingleFlight(): Promise<void> {
  if (!refreshEnCurso) {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'Silverback',
    };

    if (esModoMockPrism()) {
      headers.Authorization = 'Bearer prism-mock-token';
    }

    const prefer = obtenerHeaderPreferDev();
    if (prefer) {
      headers.Prefer = prefer;
    }

    refreshEnCurso = axios
      .post<AuthSessionResponseDto>(`${API_BASE_URL}/auth/refresh`, undefined, {
        withCredentials: true,
        headers,
      })
      .then((res) => {
        if (res.data?.usuario && manejadorSesionRefrescada) {
          manejadorSesionRefrescada(res.data.usuario);
        }
      })
      .catch((errorRefresh: unknown) => {
        const errorApi = extraerErrorApi(errorRefresh);
        const motivo: MotivoSesionExpirada =
          errorApi.violationCode === 'CUENTA_INACTIVA'
            ? 'inactive'
            : 'session_expired';
        notificarSesionExpirada(motivo);
        throw errorRefresh;
      })
      .finally(() => {
        refreshEnCurso = null;
      });
  }

  return refreshEnCurso;
}

// Instancia centralizada apuntando a NestJS (:3000) o Stoplight Prism (:4010)
export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor de petición:
// 1. Inyecta `X-Requested-With: Silverback` en todas las mutaciones (protección anti-CSRF por cookie).
// 2. En modo Contract-First (dev + NEXT_PUBLIC_USE_MOCK_API=true), adjunta Bearer de Prism y `Prefer` opcional.
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const metodo = (config.method ?? 'get').toUpperCase();

    if (config.headers) {
      if (METODOS_MUTACION.has(metodo)) {
        config.headers['X-Requested-With'] = 'Silverback';
      }

      if (esModoMockPrism() && !config.headers.Authorization) {
        config.headers.Authorization = 'Bearer prism-mock-token';
      }

      if (process.env.NODE_ENV === 'development' && !config.headers.Prefer) {
        const preferActivo = obtenerHeaderPreferDev();
        if (preferActivo) {
          config.headers.Prefer = preferActivo;
        }
      }
    }

    return config;
  },
  (error: unknown) => Promise.reject(error),
);

// Interceptor de respuesta:
// 1. Redirige a `/sin-centro?reason=no_center` ante `403 SIN_CENTRO_ASIGNADO`.
// 2. Ejecuta cola single-flight para renovar sesión ante `401`.
api.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (!axios.isAxiosError(error)) {
      return Promise.reject(error);
    }

    const status = error.response?.status;
    const errorNormalizado = extraerErrorApi(error);

    if (status === 403 && errorNormalizado.violationCode === 'SIN_CENTRO_ASIGNADO') {
      notificarSinCentroAsignado();
      return Promise.reject(error);
    }

    const configOriginal = error.config as AxiosRequestConfigConReintento | undefined;

    if (
      status !== 401 ||
      !configOriginal ||
      configOriginal._yaReintentado ||
      configOriginal._omitirRefresh ||
      esRutaExcluidaDeRefresh(configOriginal.url)
    ) {
      return Promise.reject(error);
    }

    if (errorNormalizado.violationCode === 'CUENTA_INACTIVA') {
      notificarSesionExpirada('inactive');
      return Promise.reject(error);
    }

    configOriginal._yaReintentado = true;

    try {
      await ejecutarRefreshSingleFlight();
      return await api.request(configOriginal);
    } catch {
      return Promise.reject(error);
    }
  },
);

// =========================================================================
// NORMALIZADOR CENTRAL DE ERRORES HTTP (400, 401, 403, 409, 429)
// =========================================================================

export interface ApiErrorNormalizado {
  statusCode: number;
  message: string;
  violationCode?: string;
  detalles?: Record<string, unknown>;
}

function esObjetoPlano(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

/**
 * Extrae una estructura determinística desde errores de Axios/DominioExceptionFilter.
 * Preserva `statusCode` (400/401/403/409/429), `message`, `violationCode` y `detalles`.
 */
export function extraerErrorApi(error: unknown): ApiErrorNormalizado {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status ?? 0;
    const data = error.response?.data;

    if (esObjetoPlano(data)) {
      const rawStatus =
        typeof data.statusCode === 'number' ? data.statusCode : status;

      let message = 'Ocurrió un error al comunicarse con el servidor.';
      if (typeof data.message === 'string' && data.message.trim().length > 0) {
        message = data.message;
      } else if (Array.isArray(data.message)) {
        const mensajes = data.message.filter(
          (item): item is string => typeof item === 'string' && item.trim().length > 0,
        );
        if (mensajes.length > 0) {
          message = mensajes.join('. ');
        }
      } else if (error.message) {
        message = error.message;
      }

      const violationCode =
        typeof data.violationCode === 'string' ? data.violationCode : undefined;
      const detalles = esObjetoPlano(data.detalles) ? data.detalles : undefined;

      return {
        statusCode: rawStatus,
        message,
        violationCode,
        detalles,
      };
    }

    return {
      statusCode: status,
      message: error.message || 'Error de conexión con el servidor.',
    };
  }

  if (error instanceof Error) {
    return {
      statusCode: 0,
      message: error.message,
    };
  }

  return {
    statusCode: 0,
    message: 'Ocurrió un error inesperado.',
  };
}
