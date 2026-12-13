// frontend/src/services/api.ts
// Configuración central de Axios para comunicarse con el Backend NestJS (:3000) o Stoplight Prism (:4010).
// Incluye interceptores de sesión/mock, soporte opcional de header `Prefer` para Prism en dev,
// y el normalizador central de errores HTTP (`extraerErrorApi`) para 400, 403 y 409.

import axios, { InternalAxiosRequestConfig } from 'axios';
import { normalizarRolUsuario, type RolUsuario } from '@/types/roles';

// =========================================================================
// SESIÓN ÚNICA DEL MOCK DE DESARROLLO
// Cambiar aquí el rol y el usuario mantiene sincronizados los headers,
// la visualización del layout, los menús y las llamadas a la API.
// =========================================================================
export const MOCK_SESSION: { role: RolUsuario; userId: string } = {
  role: 'CONTRALOR', // Cambiar a 'JEFA', 'CONTRALOR', 'AUDITOR' o 'ADMIN' según el rol que quieras simular
  userId: 'a8f99f0d-c949-4feb-b849-44a5305e2f45',
};

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api/v1';

/**
 * Obtiene el rol activo. En desarrollo sin login, `MOCK_SESSION.role`
 * es la fuente de verdad directa para reflejar los cambios de inmediato al guardar.
 */
export const obtenerRolActivo = (): RolUsuario => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('jwt_token');
    // Solo si hay un token real de login se respeta la sesión guardada en storage
    if (token) {
      const rolGuardado = normalizarRolUsuario(localStorage.getItem('mock_role'));
      if (rolGuardado) return rolGuardado;
    }
  }
  return MOCK_SESSION.role;
};

/**
 * Obtiene el ID del usuario activo. En desarrollo sin login, `MOCK_SESSION.userId`
 * es la fuente de verdad directa.
 */
export const obtenerUsuarioIdActivo = (): string => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('jwt_token');
    if (token) {
      const idGuardado = localStorage.getItem('mock_user_id');
      if (idGuardado) return idGuardado;
    }
  }
  return MOCK_SESSION.userId;
};

// Instancia centralizada apuntando a NestJS (:3000) o Stoplight Prism (:4010)
export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor de petición: adjunta JWT / headers mock dev y header Prefer opcional para Prism
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('jwt_token') : null;
    const rolActual = obtenerRolActivo();
    const usuarioIdActual = obtenerUsuarioIdActivo();

    if (config.headers) {
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      config.headers['x-mock-role'] = rolActual;
      config.headers['x-mock-user-id'] = usuarioIdActual;

      // Soporte opcional para seleccionar escenarios en Stoplight Prism durante desarrollo
      if (process.env.NODE_ENV === 'development' && !config.headers.Prefer) {
        const preferStorage =
          typeof window !== 'undefined' ? localStorage.getItem('prism_prefer') : null;
        const preferEnv = process.env.NEXT_PUBLIC_PRISM_PREFER;
        const preferActivo = preferStorage || preferEnv;
        if (preferActivo) {
          config.headers.Prefer = preferActivo;
        }
      }
    }

    return config;
  },
  (error) => Promise.reject(error),
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('jwt_token');
      }
    }
    return Promise.reject(error);
  },
);

// =========================================================================
// NORMALIZADOR CENTRAL DE ERRORES HTTP (Sprint 3: 400, 403, 409)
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
 * Permite reaccionar de forma explícita a códigos de violación (400, 403, 409).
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
