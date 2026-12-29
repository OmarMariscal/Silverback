// frontend/src/services/auth.service.ts
// Capa de servicios HTTP para los 11 endpoints oficiales de /api/v1/auth/* (Sprint 04)
// y adaptadores puros DTO (snake_case) -> contratos UI (camelCase).
// Opera exclusivamente con cookies HttpOnly via `api.ts`; cero localStorage ni mocks manuales.

import { api } from './api';
import { formatearFechaLatam } from '@/lib/date-formatter';
import type {
  AceptarInvitacionRequestDto,
  AuthLoginRequestDto,
  AuthSessionResponseDto,
  CambiarPasswordRequestDto,
  MensajeOperacionResponseDto,
  RecuperarPasswordRequestDto,
  RestablecerPasswordRequestDto,
  RolInvitableApi,
  UsuarioSesionDto,
  ValidarInvitacionResponseDto,
  ValidarTokenRecuperacionResponseDto,
  ValidarTokenRequestDto,
} from '@/types/auth-api';
import type { DatosInvitacionUI, UsuarioSesionUI } from '@/types/auth-contratos';
import type { RolUsuario } from '@/types/roles';

const TITULOS_ACADEMICOS = new Set([
  'mtro.',
  'mtra.',
  'dr.',
  'dra.',
  'lic.',
  'ing.',
  'c.p.',
  'arq.',
  'prof.',
  'profa.',
]);

const ETIQUETAS_ROL_COMPLETO: Record<RolUsuario, string> = {
  CONTRALOR_GENERAL: 'Contraloría General',
  JEFA: 'Jefa de Auditoría',
  CONTRALOR: 'Contralor Titular',
  AUDITOR: 'Auditor Auxiliar',
};

const ETIQUETAS_ROL_INVITABLE: Record<RolInvitableApi, string> = {
  JEFA: 'Jefa de Auditoría',
  CONTRALOR: 'Contralor Titular',
  AUDITOR: 'Auditor Auxiliar',
};

/**
 * Extrae las iniciales de 2 letras ignorando títulos académicos iniciales (Mtro., Lic., Dra., etc.).
 */
export function obtenerInicialesNombre(nombreCompleto: string): string {
  const palabras = nombreCompleto.trim().split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return 'US';

  const sinTitulo =
    palabras.length > 1 && TITULOS_ACADEMICOS.has(palabras[0].toLowerCase())
      ? palabras.slice(1)
      : palabras;

  return (
    sinTitulo
      .slice(0, 2)
      .map((parte) => parte[0]?.toUpperCase() ?? '')
      .join('') || 'US'
  );
}

export function obtenerEtiquetaRolUsuario(rol: RolUsuario): string {
  return ETIQUETAS_ROL_COMPLETO[rol];
}

export function adaptarUsuarioSesionUI(dto: UsuarioSesionDto): UsuarioSesionUI {
  return {
    id: dto.id,
    nombreCompleto: dto.nombre_completo,
    iniciales: obtenerInicialesNombre(dto.nombre_completo),
    correo: dto.correo,
    rol: dto.rol,
    rolEtiqueta: ETIQUETAS_ROL_COMPLETO[dto.rol],
    estado: dto.estado,
    perfilId: dto.perfil_id,
    centro: dto.centro
      ? {
          id: dto.centro.id,
          clave: dto.centro.clave,
          nombre: dto.centro.nombre,
        }
      : null,
    permisos: [...dto.permisos],
  };
}

export function adaptarInvitacionUI(
  dto: ValidarInvitacionResponseDto,
): DatosInvitacionUI {
  return {
    nombreCompleto: dto.nombre_completo,
    iniciales: obtenerInicialesNombre(dto.nombre_completo),
    correo: dto.correo,
    rol: dto.rol,
    rolEtiqueta: ETIQUETAS_ROL_INVITABLE[dto.rol],
    centro: dto.centro
      ? {
          id: dto.centro.id,
          clave: dto.centro.clave,
          nombre: dto.centro.nombre,
        }
      : null,
    expiraEnTexto: formatearFechaLatam(dto.expira_en),
  };
}

/**
 * Indica si un usuario activo requiere pasar por la pantalla de transición `/sin-centro`.
 */
export function requierePantallaSinCentro(usuario: UsuarioSesionUI): boolean {
  return (
    (usuario.rol === 'CONTRALOR' || usuario.rol === 'AUDITOR') &&
    usuario.centro === null
  );
}

export const authService = {
  /** 1. POST /api/v1/auth/login */
  login: async (
    payload: AuthLoginRequestDto,
  ): Promise<AuthSessionResponseDto> => {
    const res = await api.post<AuthSessionResponseDto>('/auth/login', payload);
    return res.data;
  },

  /** 2. GET /api/v1/auth/me */
  obtenerSesionActual: async (): Promise<AuthSessionResponseDto> => {
    const res = await api.get<AuthSessionResponseDto>('/auth/me');
    return res.data;
  },

  /** 3. POST /api/v1/auth/refresh */
  refrescarSesion: async (): Promise<AuthSessionResponseDto> => {
    const res = await api.post<AuthSessionResponseDto>('/auth/refresh');
    return res.data;
  },

  /** 4. POST /api/v1/auth/logout */
  logout: async (): Promise<MensajeOperacionResponseDto> => {
    const res = await api.post<MensajeOperacionResponseDto>('/auth/logout');
    return res.data;
  },

  /** 5. POST /api/v1/auth/logout-all */
  logoutAll: async (): Promise<MensajeOperacionResponseDto> => {
    const res = await api.post<MensajeOperacionResponseDto>('/auth/logout-all');
    return res.data;
  },

  /** 6. POST /api/v1/auth/cambiar-password */
  cambiarPassword: async (
    payload: CambiarPasswordRequestDto,
  ): Promise<MensajeOperacionResponseDto> => {
    const res = await api.post<MensajeOperacionResponseDto>(
      '/auth/cambiar-password',
      payload,
    );
    return res.data;
  },

  /** 7. POST /api/v1/auth/recuperar-password */
  solicitarRecuperacionPassword: async (
    payload: RecuperarPasswordRequestDto,
  ): Promise<MensajeOperacionResponseDto> => {
    const res = await api.post<MensajeOperacionResponseDto>(
      '/auth/recuperar-password',
      payload,
    );
    return res.data;
  },

  /** 8. POST /api/v1/auth/restablecer-password/validar */
  validarTokenRecuperacion: async (
    payload: ValidarTokenRequestDto,
  ): Promise<ValidarTokenRecuperacionResponseDto> => {
    const res = await api.post<ValidarTokenRecuperacionResponseDto>(
      '/auth/restablecer-password/validar',
      payload,
    );
    return res.data;
  },

  /** 9. POST /api/v1/auth/restablecer-password */
  restablecerPassword: async (
    payload: RestablecerPasswordRequestDto,
  ): Promise<MensajeOperacionResponseDto> => {
    const res = await api.post<MensajeOperacionResponseDto>(
      '/auth/restablecer-password',
      payload,
    );
    return res.data;
  },

  /** 10. POST /api/v1/auth/invitaciones/validar */
  validarInvitacion: async (
    payload: ValidarTokenRequestDto,
  ): Promise<ValidarInvitacionResponseDto> => {
    const res = await api.post<ValidarInvitacionResponseDto>(
      '/auth/invitaciones/validar',
      payload,
    );
    return res.data;
  },

  /** 11. POST /api/v1/auth/invitaciones/aceptar */
  aceptarInvitacion: async (
    payload: AceptarInvitacionRequestDto,
  ): Promise<AuthSessionResponseDto> => {
    const res = await api.post<AuthSessionResponseDto>(
      '/auth/invitaciones/aceptar',
      payload,
    );
    return res.data;
  },
};
