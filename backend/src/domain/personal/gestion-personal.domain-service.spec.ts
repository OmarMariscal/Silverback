import { CodigoDeViolacion } from '@domain/codigos/codigo-violado.enum';
import { ReglaNegocioException } from '@domain/excepciones/regla-negocio.exception';
import { crearActor } from '@domain/roles/actor.factory';
import { Roles } from '@domain/roles/roles.enum';
import { EstadoUsuario } from './estado-usuario.enum';
import {
  GestionPersonalDomainService,
  MAX_LONGITUD_MOTIVO_BAJA,
} from './gestion-personal.domain-service';
import { CentroDestinoGestion } from './interfaces/centro-destino-gestion.interface';
import { SujetoGestionPersonal } from './interfaces/sujeto-gestion-personal.interface';

const ID_JEFA = '11111111-1111-4111-8111-111111111111';
const ID_CONTRALOR_A = '22222222-2222-4222-8222-222222222222';
const ID_CONTRALOR_B = '33333333-3333-4333-8333-333333333333';
const ID_AUDITOR = '44444444-4444-4444-8444-444444444444';
const ID_CUCEI = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ID_CUVALLES = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const ID_CUCEA = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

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

function crearSujeto(
  overrides: Partial<SujetoGestionPersonal> = {},
): SujetoGestionPersonal {
  return {
    usuarioId: ID_CONTRALOR_A,
    rol: Roles.CONTRALOR,
    estado: EstadoUsuario.ACTIVO,
    centroId: ID_CUCEI,
    enJurisdiccionActor: true,
    ...overrides,
  };
}

function crearCentro(
  overrides: Partial<CentroDestinoGestion> = {},
): CentroDestinoGestion {
  return {
    centroId: ID_CUCEA,
    clave: 'CUCEA',
    activo: true,
    enJurisdiccionActor: true,
    contralorActivoUsuarioId: null,
    contralorActivoNombre: null,
    ...overrides,
  };
}

describe('GestionPersonalDomainService', () => {
  const actorJefa = crearActor(Roles.JEFA);
  const actorCg = crearActor(Roles.CONTRALOR_GENERAL);

  describe('validarTraslado', () => {
    it('debe permitir asignar (null -> C), trasladar (C1 -> C2) y desasignar (C1 -> null)', () => {
      expect(
        GestionPersonalDomainService.validarTraslado({
          actor: actorJefa,
          usuario: crearSujeto({ centroId: null }),
          centroDestino: crearCentro(),
          motivo: '  Asignación inicial  ',
        }),
      ).toBe('Asignación inicial');

      expect(
        GestionPersonalDomainService.validarTraslado({
          actor: actorJefa,
          usuario: crearSujeto({ centroId: ID_CUCEI }),
          centroDestino: crearCentro({
            centroId: ID_CUCEA,
            clave: 'CUCEA',
          }),
        }),
      ).toBeNull();

      expect(
        GestionPersonalDomainService.validarTraslado({
          actor: actorJefa,
          usuario: crearSujeto({ centroId: ID_CUCEI }),
          centroDestino: null,
          motivo: '   ',
        }),
      ).toBeNull();
    });

    it('debe permitir trasladar un AUDITOR hacia un centro con Contralor Titular activo', () => {
      expect(() =>
        GestionPersonalDomainService.validarTraslado({
          actor: actorJefa,
          usuario: crearSujeto({
            usuarioId: ID_AUDITOR,
            rol: Roles.AUDITOR,
            centroId: ID_CUCEI,
          }),
          centroDestino: crearCentro({
            centroId: ID_CUVALLES,
            clave: 'CUVALLES',
            contralorActivoUsuarioId: ID_CONTRALOR_B,
            contralorActivoNombre: 'Lic. Roberto Corona',
          }),
        }),
      ).not.toThrow();
    });

    it('debe rechazar trasladar CONTRALOR a centro ocupado con detalles exactos (409)', () => {
      const error = capturarReglaNegocioException(() =>
        GestionPersonalDomainService.validarTraslado({
          actor: actorJefa,
          usuario: crearSujeto({ centroId: ID_CUCEI }),
          centroDestino: crearCentro({
            centroId: ID_CUVALLES,
            clave: 'CUVALLES',
            contralorActivoUsuarioId: ID_CONTRALOR_B,
            contralorActivoNombre: 'Lic. Roberto Corona',
          }),
        }),
      );

      expect(error.codigoViolado).toBe(
        CodigoDeViolacion.CENTRO_CON_CONTRALOR_ACTIVO,
      );
      expect(error.detalles).toEqual({
        centro_id: ID_CUVALLES,
        centro_clave: 'CUVALLES',
        contralor_actual_nombre: 'Lic. Roberto Corona',
      });
    });

    it('debe rechazar traslado de usuario inactivo, mismo centro o centro inactivo', () => {
      const inactivo = capturarReglaNegocioException(() =>
        GestionPersonalDomainService.validarTraslado({
          actor: actorJefa,
          usuario: crearSujeto({ estado: EstadoUsuario.INACTIVO }),
          centroDestino: crearCentro(),
        }),
      );
      expect(inactivo.codigoViolado).toBe(CodigoDeViolacion.ESTADO_INVALIDO);

      const mismoCentro = capturarReglaNegocioException(() =>
        GestionPersonalDomainService.validarTraslado({
          actor: actorJefa,
          usuario: crearSujeto({ centroId: ID_CUCEI }),
          centroDestino: crearCentro({ centroId: ID_CUCEI, clave: 'CUCEI' }),
        }),
      );
      expect(mismoCentro.codigoViolado).toBe(CodigoDeViolacion.ESTADO_INVALIDO);

      const dobleNull = capturarReglaNegocioException(() =>
        GestionPersonalDomainService.validarTraslado({
          actor: actorJefa,
          usuario: crearSujeto({ centroId: null }),
          centroDestino: null,
        }),
      );
      expect(dobleNull.codigoViolado).toBe(CodigoDeViolacion.ESTADO_INVALIDO);

      const centroInactivo = capturarReglaNegocioException(() =>
        GestionPersonalDomainService.validarTraslado({
          actor: actorJefa,
          usuario: crearSujeto({ centroId: ID_CUCEI }),
          centroDestino: crearCentro({ activo: false }),
        }),
      );
      expect(centroInactivo.codigoViolado).toBe(
        CodigoDeViolacion.ESTADO_INVALIDO,
      );
    });

    it('debe bloquear acceso por rol o jurisdicción Multi-Jefa', () => {
      const rolActor = capturarReglaNegocioException(() =>
        GestionPersonalDomainService.validarTraslado({
          actor: crearActor(Roles.CONTRALOR),
          usuario: crearSujeto(),
          centroDestino: crearCentro(),
        }),
      );
      expect(rolActor.codigoViolado).toBe(CodigoDeViolacion.ROL_INVALIDO);

      const usuarioJefa = capturarReglaNegocioException(() =>
        GestionPersonalDomainService.validarTraslado({
          actor: actorJefa,
          usuario: crearSujeto({ rol: Roles.JEFA }),
          centroDestino: crearCentro(),
        }),
      );
      expect(usuarioJefa.codigoViolado).toBe(CodigoDeViolacion.ROL_INVALIDO);

      const usuarioFuera = capturarReglaNegocioException(() =>
        GestionPersonalDomainService.validarTraslado({
          actor: actorJefa,
          usuario: crearSujeto({ enJurisdiccionActor: false }),
          centroDestino: crearCentro(),
        }),
      );
      expect(usuarioFuera.codigoViolado).toBe(
        CodigoDeViolacion.ACCESO_DENEGADO,
      );

      const centroFuera = capturarReglaNegocioException(() =>
        GestionPersonalDomainService.validarTraslado({
          actor: actorJefa,
          usuario: crearSujeto(),
          centroDestino: crearCentro({ enJurisdiccionActor: false }),
        }),
      );
      expect(centroFuera.codigoViolado).toBe(CodigoDeViolacion.ACCESO_DENEGADO);
    });
  });

  describe('validarIntercambio', () => {
    it('debe permitir intercambio A <-> B para JEFA y CONTRALOR_GENERAL', () => {
      expect(
        GestionPersonalDomainService.validarIntercambio({
          actor: actorJefa,
          contralorA: crearSujeto({
            usuarioId: ID_CONTRALOR_A,
            centroId: ID_CUCEI,
          }),
          contralorB: crearSujeto({
            usuarioId: ID_CONTRALOR_B,
            centroId: ID_CUVALLES,
          }),
          motivo: '  Rotación bienal 2026  ',
        }),
      ).toBe('Rotación bienal 2026');

      expect(() =>
        GestionPersonalDomainService.validarIntercambio({
          actor: actorCg,
          contralorA: crearSujeto({
            usuarioId: ID_CONTRALOR_A,
            centroId: ID_CUCEI,
            enJurisdiccionActor: false,
          }),
          contralorB: crearSujeto({
            usuarioId: ID_CONTRALOR_B,
            centroId: ID_CUVALLES,
            enJurisdiccionActor: false,
          }),
        }),
      ).not.toThrow();
    });

    it('debe rechazar mismo usuario, mismo centro, centro nulo o usuario inactivo', () => {
      const mismoUsuario = capturarReglaNegocioException(() =>
        GestionPersonalDomainService.validarIntercambio({
          actor: actorJefa,
          contralorA: crearSujeto(),
          contralorB: crearSujeto({ centroId: ID_CUVALLES }),
        }),
      );
      expect(mismoUsuario.codigoViolado).toBe(
        CodigoDeViolacion.ESTADO_INVALIDO,
      );

      const mismoCentro = capturarReglaNegocioException(() =>
        GestionPersonalDomainService.validarIntercambio({
          actor: actorJefa,
          contralorA: crearSujeto({
            usuarioId: ID_CONTRALOR_A,
            centroId: ID_CUCEI,
          }),
          contralorB: crearSujeto({
            usuarioId: ID_CONTRALOR_B,
            centroId: ID_CUCEI,
          }),
        }),
      );
      expect(mismoCentro.codigoViolado).toBe(CodigoDeViolacion.ESTADO_INVALIDO);

      const sinCentro = capturarReglaNegocioException(() =>
        GestionPersonalDomainService.validarIntercambio({
          actor: actorJefa,
          contralorA: crearSujeto({
            usuarioId: ID_CONTRALOR_A,
            centroId: null,
          }),
          contralorB: crearSujeto({
            usuarioId: ID_CONTRALOR_B,
            centroId: ID_CUVALLES,
          }),
        }),
      );
      expect(sinCentro.codigoViolado).toBe(CodigoDeViolacion.ESTADO_INVALIDO);

      const inactivo = capturarReglaNegocioException(() =>
        GestionPersonalDomainService.validarIntercambio({
          actor: actorJefa,
          contralorA: crearSujeto({
            usuarioId: ID_CONTRALOR_A,
            centroId: ID_CUCEI,
          }),
          contralorB: crearSujeto({
            usuarioId: ID_CONTRALOR_B,
            centroId: ID_CUVALLES,
            estado: EstadoUsuario.INACTIVO,
          }),
        }),
      );
      expect(inactivo.codigoViolado).toBe(CodigoDeViolacion.ESTADO_INVALIDO);
    });

    it('debe rechazar roles distintos a CONTRALOR o personal fuera de jurisdicción', () => {
      const conAuditor = capturarReglaNegocioException(() =>
        GestionPersonalDomainService.validarIntercambio({
          actor: actorJefa,
          contralorA: crearSujeto({
            usuarioId: ID_CONTRALOR_A,
            centroId: ID_CUCEI,
          }),
          contralorB: crearSujeto({
            usuarioId: ID_AUDITOR,
            rol: Roles.AUDITOR,
            centroId: ID_CUVALLES,
          }),
        }),
      );
      expect(conAuditor.codigoViolado).toBe(CodigoDeViolacion.ROL_INVALIDO);

      const fueraJurisdiccion = capturarReglaNegocioException(() =>
        GestionPersonalDomainService.validarIntercambio({
          actor: actorJefa,
          contralorA: crearSujeto({
            usuarioId: ID_CONTRALOR_A,
            centroId: ID_CUCEI,
          }),
          contralorB: crearSujeto({
            usuarioId: ID_CONTRALOR_B,
            centroId: ID_CUVALLES,
            enJurisdiccionActor: false,
          }),
        }),
      );
      expect(fueraJurisdiccion.codigoViolado).toBe(
        CodigoDeViolacion.ACCESO_DENEGADO,
      );
    });
  });

  describe('validarInhabilitacion', () => {
    it('debe aceptar motivo_baja de exactamente 10 caracteres tras trim', () => {
      expect(
        GestionPersonalDomainService.validarInhabilitacion({
          actor: actorJefa,
          usuario: crearSujeto(),
          motivoBaja: '  1234567890  ',
          actorUsuarioId: ID_JEFA,
        }),
      ).toBe('1234567890');
    });

    it('debe rechazar motivo_baja menor a 10 caracteres, solo espacios o mayor a 1000', () => {
      for (const motivoBaja of [
        '123456789',
        '          ',
        'x'.repeat(MAX_LONGITUD_MOTIVO_BAJA + 1),
      ]) {
        const error = capturarReglaNegocioException(() =>
          GestionPersonalDomainService.validarInhabilitacion({
            actor: actorJefa,
            usuario: crearSujeto(),
            motivoBaja,
          }),
        );
        expect(error.codigoViolado).toBe(CodigoDeViolacion.DATOS_INSUFICIENTES);
      }
    });

    it('debe rechazar baja redundante, auto-inhabilitación y acceso fuera de jurisdicción', () => {
      const yaInactivo = capturarReglaNegocioException(() =>
        GestionPersonalDomainService.validarInhabilitacion({
          actor: actorJefa,
          usuario: crearSujeto({ estado: EstadoUsuario.INACTIVO }),
          motivoBaja: 'Cambio de adscripción definitivo.',
        }),
      );
      expect(yaInactivo.codigoViolado).toBe(CodigoDeViolacion.ESTADO_INVALIDO);

      const autoBaja = capturarReglaNegocioException(() =>
        GestionPersonalDomainService.validarInhabilitacion({
          actor: actorJefa,
          usuario: crearSujeto({ usuarioId: ID_JEFA, rol: Roles.JEFA }),
          motivoBaja: 'Intento de auto-inhabilitación.',
          actorUsuarioId: ID_JEFA,
        }),
      );
      expect(autoBaja.codigoViolado).toBe(CodigoDeViolacion.ESTADO_INVALIDO);

      const fueraJurisdiccion = capturarReglaNegocioException(() =>
        GestionPersonalDomainService.validarInhabilitacion({
          actor: actorJefa,
          usuario: crearSujeto({ enJurisdiccionActor: false }),
          motivoBaja: 'Cambio de adscripción definitivo.',
        }),
      );
      expect(fueraJurisdiccion.codigoViolado).toBe(
        CodigoDeViolacion.ACCESO_DENEGADO,
      );
    });
  });

  describe('validarReactivacion', () => {
    it('debe permitir reactivar usuario INACTIVO con centro libre o sin centro', () => {
      expect(
        GestionPersonalDomainService.validarReactivacion({
          actor: actorJefa,
          usuario: crearSujeto({
            estado: EstadoUsuario.INACTIVO,
            centroId: null,
          }),
          centroDestino: crearCentro(),
          motivo: '  Reincorporación  ',
        }),
      ).toBe('Reincorporación');

      expect(
        GestionPersonalDomainService.validarReactivacion({
          actor: actorJefa,
          usuario: crearSujeto({
            estado: EstadoUsuario.INACTIVO,
            centroId: null,
          }),
          centroDestino: null,
        }),
      ).toBeNull();
    });

    it('debe rechazar reactivación redundante, centro ocupado o fuera de jurisdicción', () => {
      const yaActivo = capturarReglaNegocioException(() =>
        GestionPersonalDomainService.validarReactivacion({
          actor: actorJefa,
          usuario: crearSujeto({ estado: EstadoUsuario.ACTIVO }),
          centroDestino: null,
        }),
      );
      expect(yaActivo.codigoViolado).toBe(CodigoDeViolacion.ESTADO_INVALIDO);

      const ocupado = capturarReglaNegocioException(() =>
        GestionPersonalDomainService.validarReactivacion({
          actor: actorJefa,
          usuario: crearSujeto({
            estado: EstadoUsuario.INACTIVO,
            centroId: null,
          }),
          centroDestino: crearCentro({
            contralorActivoUsuarioId: ID_CONTRALOR_B,
            contralorActivoNombre: 'Lic. Roberto Corona',
          }),
        }),
      );
      expect(ocupado.codigoViolado).toBe(
        CodigoDeViolacion.CENTRO_CON_CONTRALOR_ACTIVO,
      );

      const fueraJurisdiccion = capturarReglaNegocioException(() =>
        GestionPersonalDomainService.validarReactivacion({
          actor: actorJefa,
          usuario: crearSujeto({
            estado: EstadoUsuario.INACTIVO,
            enJurisdiccionActor: false,
          }),
          centroDestino: null,
        }),
      );
      expect(fueraJurisdiccion.codigoViolado).toBe(
        CodigoDeViolacion.ACCESO_DENEGADO,
      );
    });
  });
});
