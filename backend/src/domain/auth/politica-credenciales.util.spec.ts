import { CodigoDeViolacion } from '@domain/codigos/codigo-violado.enum';
import { ReglaNegocioException } from '@domain/excepciones/regla-negocio.exception';
import {
  BYTES_TOKEN_SEGURO,
  calcularEstadoBloqueo,
  DURACION_BLOQUEO_MINUTOS,
  generarTokenSeguro,
  hashearTokenSha256,
  MAX_LONGITUD_PASSWORD,
  normalizarCorreo,
  parsearDominiosPermitidos,
  validarDominioPermitido,
  validarPoliticaPassword,
  verificarCuentaNoBloqueada,
} from './politica-credenciales.util';

function capturarReglaNegocioException(
  fn: () => unknown,
): ReglaNegocioException {
  try {
    fn();
  } catch (error: unknown) {
    expect(error).toBeInstanceOf(ReglaNegocioException);
    if (error instanceof ReglaNegocioException) {
      return error;
    }
    throw error;
  }

  throw new Error('Se esperaba que se lanzara ReglaNegocioException.');
}

describe('politica-credenciales.util', () => {
  describe('normalizarCorreo', () => {
    it('debe recortar espacios externos y convertir a minúsculas', () => {
      expect(normalizarCorreo('  Braulio.Vicente@Academicos.UDG.MX  ')).toBe(
        'braulio.vicente@academicos.udg.mx',
      );
    });

    it('debe rechazar correos vacíos, con espacios internos o estructura inválida', () => {
      const invalidos = [
        '',
        '   ',
        'sin-arroba.udg.mx',
        '@academicos.udg.mx',
        'usuario@',
        'a@b@c.mx',
        'juan perez@academicos.udg.mx',
      ];

      for (const correo of invalidos) {
        const error = capturarReglaNegocioException(() =>
          normalizarCorreo(correo),
        );
        expect(error.codigoViolado).toBe(CodigoDeViolacion.DATOS_INSUFICIENTES);
      }
    });
  });

  describe('parsearDominiosPermitidos y validarDominioPermitido', () => {
    it('debe retornar arreglo vacío cuando ALLOWED_EMAIL_DOMAINS no está definido o está en blanco', () => {
      expect(parsearDominiosPermitidos(undefined)).toEqual([]);
      expect(parsearDominiosPermitidos(null)).toEqual([]);
      expect(parsearDominiosPermitidos('')).toEqual([]);
      expect(parsearDominiosPermitidos(' , , ')).toEqual([]);
    });

    it('debe normalizar mayúsculas, espacios, arrobas iniciales y duplicados', () => {
      expect(
        parsearDominiosPermitidos(
          ' @Academicos.UDG.mx , cucei.udg.mx, ACADEMICOS.udg.mx ',
        ),
      ).toEqual(['academicos.udg.mx', 'cucei.udg.mx']);
    });

    it('debe permitir cualquier dominio cuando la lista está vacía', () => {
      expect(() =>
        validarDominioPermitido('externo@gmail.com', ''),
      ).not.toThrow();
      expect(() =>
        validarDominioPermitido('externo@gmail.com', null),
      ).not.toThrow();
      expect(() =>
        validarDominioPermitido('externo@gmail.com', []),
      ).not.toThrow();
    });

    it('debe aceptar coincidencia exacta insensible a mayúsculas y soportar arreglo', () => {
      expect(() =>
        validarDominioPermitido(
          'Laura.Mendez@ACADEMICOS.UDG.MX',
          'academicos.udg.mx,udg.mx',
        ),
      ).not.toThrow();

      expect(() =>
        validarDominioPermitido('laura@cucei.udg.mx', [
          '@CUCEI.udg.mx',
          'academicos.udg.mx',
        ]),
      ).not.toThrow();
    });

    it('debe rechazar dominios no autorizados y sufijos engañosos', () => {
      const casos = [
        'externo@gmail.com',
        'atacante@evil-academicos.udg.mx',
        'atacante@sub.academicos.udg.mx',
      ];

      for (const correo of casos) {
        const error = capturarReglaNegocioException(() =>
          validarDominioPermitido(correo, 'academicos.udg.mx'),
        );
        expect(error.codigoViolado).toBe(
          CodigoDeViolacion.DOMINIO_CORREO_NO_PERMITIDO,
        );
      }
    });
  });

  describe('validarPoliticaPassword', () => {
    it('debe aceptar contraseñas válidas de >= 10 chars con mayúscula, minúscula, dígito y espacios', () => {
      expect(() => validarPoliticaPassword('Contralor1')).not.toThrow();
      expect(() =>
        validarPoliticaPassword('Mi Clave 2026!', 'OtraClave2025!'),
      ).not.toThrow();
    });

    it('debe rechazar contraseñas menores a 10 caracteres o mayores a 128', () => {
      const corta = capturarReglaNegocioException(() =>
        validarPoliticaPassword('Short1Aaa'),
      );
      expect(corta.codigoViolado).toBe(CodigoDeViolacion.PASSWORD_DEBIL);

      const larga = capturarReglaNegocioException(() =>
        validarPoliticaPassword(`Aa1${'x'.repeat(MAX_LONGITUD_PASSWORD)}`),
      );
      expect(larga.codigoViolado).toBe(CodigoDeViolacion.PASSWORD_DEBIL);
    });

    it('debe exigir mayúscula ASCII, minúscula ASCII y dígito reportando requisitos incumplidos', () => {
      const sinMayuscula = capturarReglaNegocioException(() =>
        validarPoliticaPassword('contralor2026'),
      );
      expect(sinMayuscula.codigoViolado).toBe(CodigoDeViolacion.PASSWORD_DEBIL);
      expect(sinMayuscula.detalles?.requisitos_incumplidos).toHaveLength(1);

      const sinMinuscula = capturarReglaNegocioException(() =>
        validarPoliticaPassword('CONTRALOR2026'),
      );
      expect(sinMinuscula.codigoViolado).toBe(CodigoDeViolacion.PASSWORD_DEBIL);

      const sinDigito = capturarReglaNegocioException(() =>
        validarPoliticaPassword('ContralorSeguro'),
      );
      expect(sinDigito.codigoViolado).toBe(CodigoDeViolacion.PASSWORD_DEBIL);
    });

    it('no debe aceptar letras acentuadas como reemplazo de mayúscula o minúscula ASCII', () => {
      const soloAcentoMayus = capturarReglaNegocioException(() =>
        validarPoliticaPassword('contralórÁ1'),
      );
      expect(soloAcentoMayus.codigoViolado).toBe(
        CodigoDeViolacion.PASSWORD_DEBIL,
      );
    });

    it('debe rechazar cuando la nueva contraseña es igual a la actual', () => {
      const error = capturarReglaNegocioException(() =>
        validarPoliticaPassword('Contralor2026!', 'Contralor2026!'),
      );
      expect(error.codigoViolado).toBe(CodigoDeViolacion.PASSWORD_DEBIL);
      expect(error.detalles?.requisitos_incumplidos).toContain(
        'La nueva contraseña debe ser distinta a la contraseña actual.',
      );
    });
  });

  describe('calcularEstadoBloqueo y verificarCuentaNoBloqueada', () => {
    const ahora = new Date('2026-12-25T18:00:00.000Z');

    it('no debe bloquear entre 0 y 4 intentos fallidos', () => {
      for (let intentos = 0; intentos <= 4; intentos++) {
        const estado = calcularEstadoBloqueo(intentos, ahora);
        expect(estado).toEqual({
          intentosFallidos: intentos,
          bloqueado: false,
          bloqueadoHasta: null,
          minutosRestantes: 0,
        });
      }
    });

    it('debe bloquear por 15 minutos a partir del 5.º intento fallido', () => {
      const quinto = calcularEstadoBloqueo(5, ahora);
      expect(quinto.bloqueado).toBe(true);
      expect(quinto.minutosRestantes).toBe(DURACION_BLOQUEO_MINUTOS);
      expect(quinto.bloqueadoHasta?.toISOString()).toBe(
        '2026-12-25T18:15:00.000Z',
      );

      const sexto = calcularEstadoBloqueo(6, ahora);
      expect(sexto.bloqueado).toBe(true);
      expect(sexto.minutosRestantes).toBe(DURACION_BLOQUEO_MINUTOS);
    });

    it('debe rechazar contadores de intentos negativos o no enteros', () => {
      const negativo = capturarReglaNegocioException(() =>
        calcularEstadoBloqueo(-1, ahora),
      );
      expect(negativo.codigoViolado).toBe(
        CodigoDeViolacion.DATOS_INSUFICIENTES,
      );

      const decimal = capturarReglaNegocioException(() =>
        calcularEstadoBloqueo(2.5, ahora),
      );
      expect(decimal.codigoViolado).toBe(CodigoDeViolacion.DATOS_INSUFICIENTES);
    });

    it('debe lanzar CUENTA_BLOQUEADA_TEMPORALMENTE con detalles si sigue dentro de la ventana', () => {
      const bloqueadoHasta = new Date('2026-12-25T18:12:30.000Z');
      const error = capturarReglaNegocioException(() =>
        verificarCuentaNoBloqueada(bloqueadoHasta, ahora),
      );

      expect(error.codigoViolado).toBe(
        CodigoDeViolacion.CUENTA_BLOQUEADA_TEMPORALMENTE,
      );
      expect(error.detalles).toEqual({
        bloqueado_hasta: '2026-12-25T18:12:30.000Z',
        minutos_restantes: 13,
      });
    });

    it('no debe bloquear si bloqueadoHasta es null, igual o anterior a ahora', () => {
      expect(() => verificarCuentaNoBloqueada(null, ahora)).not.toThrow();
      expect(() => verificarCuentaNoBloqueada(ahora, ahora)).not.toThrow();
      expect(() =>
        verificarCuentaNoBloqueada(new Date('2026-12-25T17:59:59.999Z'), ahora),
      ).not.toThrow();
    });
  });

  describe('generarTokenSeguro y hashearTokenSha256', () => {
    it('debe generar tokens base64url únicos de 43 caracteres por defecto (32 bytes)', () => {
      const t1 = generarTokenSeguro();
      const t2 = generarTokenSeguro(BYTES_TOKEN_SEGURO);

      expect(t1).toHaveLength(43);
      expect(t2).toHaveLength(43);
      expect(t1).not.toBe(t2);
      expect(t1).toMatch(/^[A-Za-z0-9_-]+$/);
    });

    it('debe rechazar tamaños de token menores a 24 bytes o no enteros', () => {
      const corto = capturarReglaNegocioException(() => generarTokenSeguro(16));
      expect(corto.codigoViolado).toBe(CodigoDeViolacion.DATOS_INSUFICIENTES);

      const decimal = capturarReglaNegocioException(() =>
        generarTokenSeguro(32.5),
      );
      expect(decimal.codigoViolado).toBe(CodigoDeViolacion.DATOS_INSUFICIENTES);
    });

    it('debe calcular un hash SHA-256 determinista de 64 chars hex y sensible a cambios', () => {
      const token = generarTokenSeguro();
      const hash1 = hashearTokenSha256(token);
      const hash2 = hashearTokenSha256(token);
      const hashDistinto = hashearTokenSha256(`${token}a`);

      expect(hash1).toMatch(/^[a-f0-9]{64}$/);
      expect(hash1).toBe(hash2);
      expect(hash1).not.toBe(hashDistinto);
    });

    it('debe rechazar tokens vacíos o de solo espacios al hashear', () => {
      const vacio = capturarReglaNegocioException(() => hashearTokenSha256(''));
      expect(vacio.codigoViolado).toBe(
        CodigoDeViolacion.TOKEN_INVALIDO_O_EXPIRADO,
      );

      const espacios = capturarReglaNegocioException(() =>
        hashearTokenSha256('   '),
      );
      expect(espacios.codigoViolado).toBe(
        CodigoDeViolacion.TOKEN_INVALIDO_O_EXPIRADO,
      );
    });
  });
});
