import { CodigoDeViolacion } from '@domain/codigos/codigo-violado.enum';
import { ReglaNegocioException } from '@domain/excepciones/regla-negocio.exception';
import { ConfigService } from '@nestjs/config';
import { CookieOptions, Request, Response } from 'express';
import { AuthConfig } from '../interfaces/auth-config.interface';
import { AuthCookieTokens } from '../interfaces/auth-cookie-tokens.interface';
import { AuthRequestMeta } from '../interfaces/auth-request-meta.interface';

export const COOKIE_ACCESS_TOKEN = 'sb_access_token';
export const COOKIE_REFRESH_TOKEN = 'sb_refresh_token';
export const PATH_REFRESH_COOKIE = '/api/v1/auth';
export const HEADER_CSRF = 'x-requested-with';
export const VALOR_HEADER_CSRF = 'Silverback';

export const MS_POR_SEGUNDO = 1_000;
export const MS_POR_MINUTO = 60_000;
export const MS_POR_HORA = 3_600_000;
export const MS_POR_DIA = 86_400_000;

const MAX_USER_AGENT_LENGTH = 512;
const MAX_IP_LENGTH = 128;

const METODOS_MUTANTES: ReadonlySet<string> = new Set([
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
]);

const REGEX_DURACION = /^(\d+)([smhd])$/i;

const MULTIPLICADORES_DURACION: Record<string, number> = {
  s: MS_POR_SEGUNDO,
  m: MS_POR_MINUTO,
  h: MS_POR_HORA,
  d: MS_POR_DIA,
};

/**
 * Convierte una duración compacta (ej. "15m", "900s", "1h", "7d") a milisegundos.
 */
export function parsearDuracionMs(valor: string, fallbackMs: number): number {
  const limpio = valor.trim();
  const match = REGEX_DURACION.exec(limpio);
  if (!match) {
    return fallbackMs;
  }

  const cantidad = Number.parseInt(match[1], 10);
  const unidad = match[2].toLowerCase();
  const multiplicador = MULTIPLICADORES_DURACION[unidad];

  if (!Number.isFinite(cantidad) || cantidad <= 0 || !multiplicador) {
    return fallbackMs;
  }

  return cantidad * multiplicador;
}

function parsearEnteroPositivo(
  valor: string | undefined,
  fallback: number,
): number {
  if (!valor) {
    return fallback;
  }

  const parsed = Number.parseInt(valor.trim(), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function cargarAuthConfig(configService: ConfigService): AuthConfig {
  const secretRaw = configService.get<string>('JWT_ACCESS_SECRET', '');
  const jwtAccessSecret = secretRaw.trim();
  if (!jwtAccessSecret) {
    throw new Error(
      'Falta la variable de entorno obligatoria JWT_ACCESS_SECRET.',
    );
  }

  const accessTtlRaw = configService.get<string>('JWT_ACCESS_TTL', '15m');
  const jwtAccessMaxAgeMs = parsearDuracionMs(accessTtlRaw, 15 * MS_POR_MINUTO);
  const jwtAccessExpiresInSeconds = Math.max(
    1,
    Math.floor(jwtAccessMaxAgeMs / MS_POR_SEGUNDO),
  );

  const refreshTtlDays = parsearEnteroPositivo(
    configService.get<string>('JWT_REFRESH_TTL_DAYS'),
    7,
  );
  const refreshRememberTtlDays = parsearEnteroPositivo(
    configService.get<string>('JWT_REFRESH_REMEMBER_TTL_DAYS'),
    30,
  );
  const invitationTtlHours = parsearEnteroPositivo(
    configService.get<string>('INVITATION_TTL_HOURS'),
    72,
  );
  const passwordResetTtlMinutes = parsearEnteroPositivo(
    configService.get<string>('PASSWORD_RESET_TTL_MINUTES'),
    30,
  );
  const frontendUrl = configService
    .get<string>('FRONTEND_URL', 'http://localhost:3001')
    .trim()
    .replace(/\/+$/, '');
  const isProduction =
    configService.get<string>('NODE_ENV', 'development') === 'production';

  return {
    jwtAccessSecret,
    jwtAccessMaxAgeMs,
    jwtAccessExpiresInSeconds,
    refreshTtlDays,
    refreshRememberTtlDays,
    invitationTtlHours,
    passwordResetTtlMinutes,
    frontendUrl,
    isProduction,
  };
}

export function opcionesBaseAccessCookie(isProduction: boolean): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProduction,
    path: '/',
  };
}

export function opcionesBaseRefreshCookie(
  isProduction: boolean,
): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProduction,
    path: PATH_REFRESH_COOKIE,
  };
}

export function establecerCookiesSesion(
  res: Response,
  tokens: AuthCookieTokens,
  accessMaxAgeMs: number,
  isProduction: boolean,
): void {
  res.cookie(COOKIE_ACCESS_TOKEN, tokens.accessToken, {
    ...opcionesBaseAccessCookie(isProduction),
    maxAge: accessMaxAgeMs,
  });

  res.cookie(COOKIE_REFRESH_TOKEN, tokens.refreshToken, {
    ...opcionesBaseRefreshCookie(isProduction),
    maxAge: tokens.refreshMaxAgeMs,
  });
}

export function limpiarCookiesSesion(
  res: Response,
  isProduction: boolean,
): void {
  res.clearCookie(COOKIE_ACCESS_TOKEN, opcionesBaseAccessCookie(isProduction));
  res.clearCookie(
    COOKIE_REFRESH_TOKEN,
    opcionesBaseRefreshCookie(isProduction),
  );
}

export function extraerCookie(req: Request, nombre: string): string | null {
  const cookies = req.cookies as Record<string, unknown> | undefined;
  if (!cookies || typeof cookies !== 'object') {
    return null;
  }

  const valor = cookies[nombre];
  if (typeof valor !== 'string') {
    return null;
  }

  const limpio = valor.trim();
  return limpio.length > 0 ? limpio : null;
}

export function extraerTokenBearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (typeof header !== 'string') {
    return null;
  }

  const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
  return match ? match[1] : null;
}

export function esMetodoMutante(metodo: string | undefined): boolean {
  if (!metodo) {
    return false;
  }

  return METODOS_MUTANTES.has(metodo.toUpperCase());
}

export function validarHeaderCsrf(req: Request): void {
  const rawHeader = req.headers[HEADER_CSRF];
  const valor = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;

  if (valor !== VALOR_HEADER_CSRF) {
    throw new ReglaNegocioException(
      'Solicitud bloqueada por protección CSRF: falta la cabecera X-Requested-With: Silverback.',
      CodigoDeViolacion.ACCESO_DENEGADO,
    );
  }
}

export function extraerMetadatosRequest(req: Request): AuthRequestMeta {
  const ipRaw = typeof req.ip === 'string' ? req.ip.trim() : '';
  const uaHeader: unknown = req.headers['user-agent'];
  let uaRaw = '';
  if (typeof uaHeader === 'string') {
    uaRaw = uaHeader.trim();
  } else if (Array.isArray(uaHeader) && typeof uaHeader[0] === 'string') {
    uaRaw = uaHeader[0].trim();
  }

  return {
    ipOrigen: ipRaw.length > 0 ? ipRaw.slice(0, MAX_IP_LENGTH) : null,
    userAgent: uaRaw.length > 0 ? uaRaw.slice(0, MAX_USER_AGENT_LENGTH) : null,
  };
}
