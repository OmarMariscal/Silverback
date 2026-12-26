import { createHash, randomBytes } from 'node:crypto';
import { CodigoDeViolacion } from '@domain/codigos/codigo-violado.enum';
import { ReglaNegocioException } from '@domain/excepciones/regla-negocio.exception';
import { EstadoBloqueo } from './interfaces/estado-bloqueo.interface';

export const MIN_LONGITUD_PASSWORD = 10;
export const MAX_LONGITUD_PASSWORD = 128;
export const MAX_INTENTOS_FALLIDOS_LOGIN = 5;
export const DURACION_BLOQUEO_MINUTOS = 15;
export const BYTES_TOKEN_SEGURO = 32;
export const MIN_BYTES_TOKEN_SEGURO = 24;

const MS_POR_MINUTO = 60_000;
const REGEX_MAYUSCULA_ASCII = /[A-Z]/;
const REGEX_MINUSCULA_ASCII = /[a-z]/;
const REGEX_DIGITO = /\d/;
const REGEX_ESPACIO = /\s/;

function validarFechaValida(fecha: Date, etiqueta: string): void {
  if (!(fecha instanceof Date) || Number.isNaN(fecha.getTime())) {
    throw new ReglaNegocioException(
      `La fecha '${etiqueta}' no es válida.`,
      CodigoDeViolacion.FECHA_INVALIDA,
    );
  }
}

/**
 * Normaliza un correo institucional aplicando trim y minúsculas,
 * validando una estructura básica única local@dominio.
 */
export function normalizarCorreo(correo: string): string {
  const limpio = correo.trim().toLowerCase();
  const partes = limpio.split('@');

  if (
    !limpio ||
    REGEX_ESPACIO.test(limpio) ||
    partes.length !== 2 ||
    !partes[0] ||
    !partes[1]
  ) {
    throw new ReglaNegocioException(
      'El correo electrónico proporcionado no tiene un formato válido.',
      CodigoDeViolacion.DATOS_INSUFICIENTES,
    );
  }

  return limpio;
}

/**
 * Convierte el valor de ALLOWED_EMAIL_DOMAINS (separado por comas) en una
 * lista normalizada sin arroba inicial ni duplicados.
 */
export function parsearDominiosPermitidos(
  dominiosEnv?: string | null,
): string[] {
  if (!dominiosEnv) {
    return [];
  }

  const unicos = new Set<string>();

  for (const entrada of dominiosEnv.split(',')) {
    const limpio = entrada.trim().toLowerCase().replace(/^@+/, '');
    if (limpio.length > 0) {
      unicos.add(limpio);
    }
  }

  return Array.from(unicos);
}

/**
 * Verifica que el dominio del correo coincida exactamente con alguno de los
 * dominios configurados en ALLOWED_EMAIL_DOMAINS. Si la lista está vacía,
 * no aplica restricción.
 */
export function validarDominioPermitido(
  correo: string,
  dominiosEnv?: string | readonly string[] | null,
): void {
  const correoNormalizado = normalizarCorreo(correo);
  let dominios: string[];

  if (typeof dominiosEnv === 'string') {
    dominios = parsearDominiosPermitidos(dominiosEnv);
  } else if (dominiosEnv !== undefined && dominiosEnv !== null) {
    const unicos = new Set<string>();
    for (const entrada of dominiosEnv) {
      const limpio = entrada.trim().toLowerCase().replace(/^@+/, '');
      if (limpio.length > 0) {
        unicos.add(limpio);
      }
    }
    dominios = Array.from(unicos);
  } else {
    dominios = [];
  }

  if (dominios.length === 0) {
    return;
  }

  const dominioCorreo = correoNormalizado.split('@')[1];

  if (!dominios.includes(dominioCorreo)) {
    throw new ReglaNegocioException(
      `El dominio del correo no está autorizado. Dominios permitidos: ${dominios.join(', ')}.`,
      CodigoDeViolacion.DOMINIO_CORREO_NO_PERMITIDO,
    );
  }
}

/**
 * Valida la política institucional de contraseñas: 10–128 caracteres, al menos
 * 1 mayúscula ASCII, 1 minúscula ASCII, 1 dígito y distinta a la actual
 * (cuando se proporciona passwordActual).
 */
export function validarPoliticaPassword(
  password: string,
  passwordActual?: string,
): void {
  const requisitosIncumplidos: string[] = [];

  if (password.length < MIN_LONGITUD_PASSWORD) {
    requisitosIncumplidos.push(
      `Debe tener al menos ${MIN_LONGITUD_PASSWORD} caracteres.`,
    );
  }

  if (password.length > MAX_LONGITUD_PASSWORD) {
    requisitosIncumplidos.push(
      `No puede exceder ${MAX_LONGITUD_PASSWORD} caracteres.`,
    );
  }

  if (!REGEX_MAYUSCULA_ASCII.test(password)) {
    requisitosIncumplidos.push('Debe incluir al menos una letra mayúscula.');
  }

  if (!REGEX_MINUSCULA_ASCII.test(password)) {
    requisitosIncumplidos.push('Debe incluir al menos una letra minúscula.');
  }

  if (!REGEX_DIGITO.test(password)) {
    requisitosIncumplidos.push('Debe incluir al menos un dígito.');
  }

  if (passwordActual !== undefined && password === passwordActual) {
    requisitosIncumplidos.push(
      'La nueva contraseña debe ser distinta a la contraseña actual.',
    );
  }

  if (requisitosIncumplidos.length > 0) {
    throw new ReglaNegocioException(
      'La contraseña no cumple con la política de seguridad requerida.',
      CodigoDeViolacion.PASSWORD_DEBIL,
      { requisitos_incumplidos: requisitosIncumplidos },
    );
  }
}

/**
 * Calcula el estado de enfriamiento tras un intento fallido de inicio de sesión.
 * Al alcanzar 5 fallos consecutivos aplica bloqueo temporal de 15 minutos.
 */
export function calcularEstadoBloqueo(
  intentosFallidos: number,
  ahora: Date = new Date(),
): EstadoBloqueo {
  if (!Number.isInteger(intentosFallidos) || intentosFallidos < 0) {
    throw new ReglaNegocioException(
      'El contador de intentos fallidos debe ser un entero mayor o igual a cero.',
      CodigoDeViolacion.DATOS_INSUFICIENTES,
    );
  }

  validarFechaValida(ahora, 'ahora');

  if (intentosFallidos >= MAX_INTENTOS_FALLIDOS_LOGIN) {
    const bloqueadoHasta = new Date(
      ahora.getTime() + DURACION_BLOQUEO_MINUTOS * MS_POR_MINUTO,
    );
    return {
      intentosFallidos,
      bloqueado: true,
      bloqueadoHasta,
      minutosRestantes: DURACION_BLOQUEO_MINUTOS,
    };
  }

  return {
    intentosFallidos,
    bloqueado: false,
    bloqueadoHasta: null,
    minutosRestantes: 0,
  };
}

/**
 * Verifica que la cuenta no se encuentre dentro de un periodo activo de
 * bloqueo temporal. En el instante exacto de expiración ya no está bloqueada.
 */
export function verificarCuentaNoBloqueada(
  bloqueadoHasta: Date | null,
  ahora: Date = new Date(),
): void {
  if (bloqueadoHasta === null) {
    return;
  }

  validarFechaValida(bloqueadoHasta, 'bloqueadoHasta');
  validarFechaValida(ahora, 'ahora');

  const msRestantes = bloqueadoHasta.getTime() - ahora.getTime();
  if (msRestantes <= 0) {
    return;
  }

  const minutosRestantes = Math.ceil(msRestantes / MS_POR_MINUTO);

  throw new ReglaNegocioException(
    `Se excedió el número de intentos fallidos. Intenta nuevamente en ${minutosRestantes} minuto(s).`,
    CodigoDeViolacion.CUENTA_BLOQUEADA_TEMPORALMENTE,
    {
      bloqueado_hasta: bloqueadoHasta.toISOString(),
      minutos_restantes: minutosRestantes,
    },
  );
}

/**
 * Genera un token criptográfico aleatorio seguro para URL en formato base64url.
 * Por defecto usa 32 bytes (43 caracteres).
 */
export function generarTokenSeguro(bytes: number = BYTES_TOKEN_SEGURO): string {
  if (!Number.isInteger(bytes) || bytes < MIN_BYTES_TOKEN_SEGURO) {
    throw new ReglaNegocioException(
      `El tamaño del token debe ser un entero mayor o igual a ${MIN_BYTES_TOKEN_SEGURO} bytes.`,
      CodigoDeViolacion.DATOS_INSUFICIENTES,
    );
  }

  return randomBytes(bytes).toString('base64url');
}

/**
 * Calcula el hash SHA-256 hexadecimal en minúsculas (64 caracteres) de un token.
 */
export function hashearTokenSha256(token: string): string {
  if (!token || !token.trim()) {
    throw new ReglaNegocioException(
      'El token proporcionado es inválido o está vacío.',
      CodigoDeViolacion.TOKEN_INVALIDO_O_EXPIRADO,
    );
  }

  return createHash('sha256').update(token, 'utf8').digest('hex');
}
