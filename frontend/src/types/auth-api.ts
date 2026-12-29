// frontend/src/types/auth-api.ts
// Alias limpios de los contratos DTO (snake_case) de Autenticación y Sesión
// generados desde docs/sprints/04-auth-y-gobernanza/openapi.yaml (Contract-First).

import type { components } from './generated/auth-gobernanza';

// ==========================================
// 1. ENUMS Y TIPOS COMPARTIDOS DEL CONTRATO
// ==========================================

export type RolUsuarioApi = components['schemas']['RolUsuario'];
export type RolInvitableApi = components['schemas']['RolInvitable'];
export type EstadoUsuarioApi = components['schemas']['EstadoUsuario'];

export type CodigoDeViolacionAuthApi =
  | 'CREDENCIALES_INVALIDAS'
  | 'CUENTA_INACTIVA'
  | 'SESION_REVOCADA'
  | 'TOKEN_INVALIDO_O_EXPIRADO'
  | 'CUENTA_BLOQUEADA_TEMPORALMENTE'
  | 'PASSWORD_DEBIL'
  | 'SIN_CENTRO_ASIGNADO'
  | 'ACCESO_DENEGADO'
  | 'ROL_INVALIDO'
  | 'CENTRO_CON_CONTRALOR_ACTIVO'
  | 'ESTADO_INVALIDO'
  | 'DATOS_INSUFICIENTES';

// ==========================================
// 2. SCHEMAS BASE Y ERRORES ESTRUCTURADOS
// ==========================================

export type HttpErrorAuthDto = components['schemas']['HttpErrorDto'];
export type MensajeOperacionResponseDto =
  components['schemas']['MensajeOperacionResponseDto'];
export type CentroResumenDto = components['schemas']['CentroResumenDto'];
export type UsuarioResumenDto = components['schemas']['UsuarioResumenDto'];

export interface DetallesCuentaBloqueadaDto {
  bloqueado_hasta?: string;
  minutos_restantes?: number;
}

export interface DetallesCentroOcupadoAuthDto {
  centro_id?: string;
  centro_clave?: string;
  contralor_actual_nombre?: string;
}

// ==========================================
// 3. SESIÓN Y LOGIN (/api/v1/auth/*)
// ==========================================

export type AuthLoginRequestDto = components['schemas']['AuthLoginRequestDto'];
export type UsuarioSesionDto = components['schemas']['UsuarioSesionDto'];
export type AuthSessionResponseDto =
  components['schemas']['AuthSessionResponseDto'];
export type CambiarPasswordRequestDto =
  components['schemas']['CambiarPasswordRequestDto'];

// ==========================================
// 4. RECUPERACIÓN DE CONTRASEÑA (US_09)
// ==========================================

export type RecuperarPasswordRequestDto =
  components['schemas']['RecuperarPasswordRequestDto'];
export type ValidarTokenRequestDto =
  components['schemas']['ValidarTokenRequestDto'];
export type ValidarTokenRecuperacionResponseDto =
  components['schemas']['ValidarTokenRecuperacionResponseDto'];
export type RestablecerPasswordRequestDto =
  components['schemas']['RestablecerPasswordRequestDto'];

// ==========================================
// 5. INVITACIONES DE REGISTRO (US_10)
// ==========================================

export type ValidarInvitacionResponseDto =
  components['schemas']['ValidarInvitacionResponseDto'];
export type AceptarInvitacionRequestDto =
  components['schemas']['AceptarInvitacionRequestDto'];
