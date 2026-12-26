import { CodigoDeViolacion } from '@domain/codigos/codigo-violado.enum';
import { ReglaNegocioException } from '@domain/excepciones/regla-negocio.exception';
import { crearActor } from '@domain/roles/actor.factory';
import { Roles } from '@domain/roles/roles.enum';
import { EstadoInvitacion } from './estado-invitacion.enum';
import { InvitacionEntity } from './invitacion.entity';

const ID_INVITACION = '11111111-1111-4111-8111-111111111111';
const ID_JEFA = '22222222-2222-4222-8222-222222222222';
const ID_CG = '00000000-0000-4000-8000-000000000000';
const ID_CENTRO_CUCEA = '33333333-3333-4333-8333-333333333333';
const ID_USUARIO_CREADO = '44444444-4444-4444-8444-444444444444';
const HASH_INICIAL = 'a'.repeat(64);
const HASH_ROTADO = 'b'.repeat(64);

const FECHA_CREACION = new Date('2026-12-23T18:00:00.000Z');
const FECHA_EXPIRACION = new Date('2026-12-26T18:00:00.000Z');
const FECHA_INTERMEDIA = new Date('2026-12-24T12:00:00.000Z');
const FECHA_DESPUES_EXP = new Date('2026-12-27T00:00:00.000Z');
const FECHA_NUEVA_EXP = new Date('2026-12-27T12:00:00.000Z');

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

function crearInvitacionPendiente(
  rol: Roles = Roles.CONTRALOR,
  centroId: string | null = ID_CENTRO_CUCEA,
): InvitacionEntity {
  const actor =
    rol === Roles.JEFA
      ? crearActor(Roles.CONTRALOR_GENERAL)
      : crearActor(Roles.JEFA);

  return InvitacionEntity.crearNueva({
    id: ID_INVITACION,
    actor,
    invitadoPorUsuarioId: rol === Roles.JEFA ? ID_CG : ID_JEFA,
    nombreCompleto: '  Mtra. Laura Méndez Ruiz  ',
    correo: '  Laura.Mendez@Academicos.UDG.mx  ',
    rol,
    centroId,
    tokenHash: HASH_INICIAL,
    expiraEn: FECHA_EXPIRACION,
    centroEnJurisdiccionActor: true,
    dominiosPermitidos: 'academicos.udg.mx',
    fechaCreacion: FECHA_CREACION,
  });
}

describe('InvitacionEntity', () => {
  describe('crearNueva y jerarquía de emisión', () => {
    it('debe permitir a JEFA invitar CONTRALOR (con o sin centro) y AUDITOR normalizando datos', () => {
      const invitacionConCentro = crearInvitacionPendiente(
        Roles.CONTRALOR,
        ID_CENTRO_CUCEA,
      );

      expect(invitacionConCentro.getEstado()).toBe(EstadoInvitacion.PENDIENTE);
      expect(invitacionConCentro.getCorreo()).toBe(
        'laura.mendez@academicos.udg.mx',
      );
      expect(invitacionConCentro.getNombreCompleto()).toBe(
        'Mtra. Laura Méndez Ruiz',
      );
      expect(invitacionConCentro.getCentroId()).toBe(ID_CENTRO_CUCEA);
      expect(invitacionConCentro.estaPendiente()).toBe(true);

      const auditorSinCentro = crearInvitacionPendiente(Roles.AUDITOR, null);
      expect(auditorSinCentro.getRol()).toBe(Roles.AUDITOR);
      expect(auditorSinCentro.getCentroId()).toBeNull();
    });

    it('debe permitir a CONTRALOR_GENERAL invitar JEFA sin centro, CONTRALOR y AUDITOR', () => {
      const invitacionJefa = crearInvitacionPendiente(Roles.JEFA, null);
      expect(invitacionJefa.getRol()).toBe(Roles.JEFA);
      expect(invitacionJefa.getCentroId()).toBeNull();

      const invitacionContralor = InvitacionEntity.crearNueva({
        id: ID_INVITACION,
        actor: crearActor(Roles.CONTRALOR_GENERAL),
        invitadoPorUsuarioId: ID_CG,
        nombreCompleto: 'Mtro. Juan Pérez',
        correo: 'juan.perez@academicos.udg.mx',
        rol: Roles.CONTRALOR,
        centroId: ID_CENTRO_CUCEA,
        tokenHash: HASH_INICIAL,
        expiraEn: FECHA_EXPIRACION,
        fechaCreacion: FECHA_CREACION,
      });
      expect(invitacionContralor.getRol()).toBe(Roles.CONTRALOR);
    });

    it('debe impedir emitir invitaciones a CONTRALOR o AUDITOR como actores', () => {
      for (const rolActor of [Roles.CONTRALOR, Roles.AUDITOR]) {
        const error = capturarReglaNegocioException(() =>
          InvitacionEntity.crearNueva({
            id: ID_INVITACION,
            actor: crearActor(rolActor),
            invitadoPorUsuarioId: ID_USUARIO_CREADO,
            nombreCompleto: 'Mtro. Juan Pérez',
            correo: 'juan@academicos.udg.mx',
            rol: Roles.AUDITOR,
            centroId: null,
            tokenHash: HASH_INICIAL,
            expiraEn: FECHA_EXPIRACION,
            fechaCreacion: FECHA_CREACION,
          }),
        );
        expect(error.codigoViolado).toBe(CodigoDeViolacion.ROL_INVALIDO);
      }
    });

    it('debe impedir invitar rol CONTRALOR_GENERAL o que JEFA invite JEFA', () => {
      const errorCg = capturarReglaNegocioException(() =>
        InvitacionEntity.crearNueva({
          id: ID_INVITACION,
          actor: crearActor(Roles.CONTRALOR_GENERAL),
          invitadoPorUsuarioId: ID_CG,
          nombreCompleto: 'Mtro. Titular',
          correo: 'titular@academicos.udg.mx',
          rol: Roles.CONTRALOR_GENERAL,
          centroId: null,
          tokenHash: HASH_INICIAL,
          expiraEn: FECHA_EXPIRACION,
          fechaCreacion: FECHA_CREACION,
        }),
      );
      expect(errorCg.codigoViolado).toBe(CodigoDeViolacion.ROL_INVALIDO);

      const errorJefaInvitaJefa = capturarReglaNegocioException(() =>
        InvitacionEntity.crearNueva({
          id: ID_INVITACION,
          actor: crearActor(Roles.JEFA),
          invitadoPorUsuarioId: ID_JEFA,
          nombreCompleto: 'Mtra. Otra Jefa',
          correo: 'otra.jefa@academicos.udg.mx',
          rol: Roles.JEFA,
          centroId: null,
          tokenHash: HASH_INICIAL,
          expiraEn: FECHA_EXPIRACION,
          fechaCreacion: FECHA_CREACION,
        }),
      );
      expect(errorJefaInvitaJefa.codigoViolado).toBe(
        CodigoDeViolacion.ROL_INVALIDO,
      );
    });

    it('debe rechazar JEFA fuera de jurisdicción y CONTRALOR_GENERAL invitando JEFA con centro', () => {
      const fueraJurisdiccion = capturarReglaNegocioException(() =>
        InvitacionEntity.crearNueva({
          id: ID_INVITACION,
          actor: crearActor(Roles.JEFA),
          invitadoPorUsuarioId: ID_JEFA,
          nombreCompleto: 'Mtra. Laura Méndez',
          correo: 'laura@academicos.udg.mx',
          rol: Roles.CONTRALOR,
          centroId: ID_CENTRO_CUCEA,
          centroEnJurisdiccionActor: false,
          tokenHash: HASH_INICIAL,
          expiraEn: FECHA_EXPIRACION,
          fechaCreacion: FECHA_CREACION,
        }),
      );
      expect(fueraJurisdiccion.codigoViolado).toBe(
        CodigoDeViolacion.ACCESO_DENEGADO,
      );

      const jefaConCentro = capturarReglaNegocioException(() =>
        InvitacionEntity.crearNueva({
          id: ID_INVITACION,
          actor: crearActor(Roles.CONTRALOR_GENERAL),
          invitadoPorUsuarioId: ID_CG,
          nombreCompleto: 'Mtra. Elena Vázquez',
          correo: 'elena@academicos.udg.mx',
          rol: Roles.JEFA,
          centroId: ID_CENTRO_CUCEA,
          tokenHash: HASH_INICIAL,
          expiraEn: FECHA_EXPIRACION,
          fechaCreacion: FECHA_CREACION,
        }),
      );
      expect(jefaConCentro.codigoViolado).toBe(
        CodigoDeViolacion.DATOS_INSUFICIENTES,
      );
    });

    it('debe validar dominio permitido, longitud de nombre y expiración futura', () => {
      const dominio = capturarReglaNegocioException(() =>
        InvitacionEntity.crearNueva({
          id: ID_INVITACION,
          actor: crearActor(Roles.JEFA),
          invitadoPorUsuarioId: ID_JEFA,
          nombreCompleto: 'Mtra. Laura Méndez',
          correo: 'laura@gmail.com',
          rol: Roles.CONTRALOR,
          centroId: ID_CENTRO_CUCEA,
          dominiosPermitidos: 'academicos.udg.mx',
          tokenHash: HASH_INICIAL,
          expiraEn: FECHA_EXPIRACION,
          fechaCreacion: FECHA_CREACION,
        }),
      );
      expect(dominio.codigoViolado).toBe(
        CodigoDeViolacion.DOMINIO_CORREO_NO_PERMITIDO,
      );

      const nombreCorto = capturarReglaNegocioException(() =>
        InvitacionEntity.crearNueva({
          id: ID_INVITACION,
          actor: crearActor(Roles.JEFA),
          invitadoPorUsuarioId: ID_JEFA,
          nombreCompleto: 'Ab',
          correo: 'ab@academicos.udg.mx',
          rol: Roles.AUDITOR,
          centroId: null,
          tokenHash: HASH_INICIAL,
          expiraEn: FECHA_EXPIRACION,
          fechaCreacion: FECHA_CREACION,
        }),
      );
      expect(nombreCorto.codigoViolado).toBe(
        CodigoDeViolacion.DATOS_INSUFICIENTES,
      );

      const fechaInvalida = capturarReglaNegocioException(() =>
        InvitacionEntity.crearNueva({
          id: ID_INVITACION,
          actor: crearActor(Roles.JEFA),
          invitadoPorUsuarioId: ID_JEFA,
          nombreCompleto: 'Mtra. Laura Méndez',
          correo: 'laura@academicos.udg.mx',
          rol: Roles.AUDITOR,
          centroId: null,
          tokenHash: HASH_INICIAL,
          expiraEn: FECHA_CREACION,
          fechaCreacion: FECHA_CREACION,
        }),
      );
      expect(fechaInvalida.codigoViolado).toBe(
        CodigoDeViolacion.FECHA_INVALIDA,
      );
    });
  });

  describe('rehidratación e invariantes del constructor', () => {
    it('debe permitir rehidratar invitaciones históricas en todos los estados', () => {
      const pendienteVencida = new InvitacionEntity(
        ID_INVITACION,
        'vencida@academicos.udg.mx',
        'Usuario Vencido',
        Roles.AUDITOR,
        null,
        EstadoInvitacion.PENDIENTE,
        HASH_INICIAL,
        FECHA_CREACION,
        ID_JEFA,
        null,
        FECHA_CREACION,
      );
      expect(pendienteVencida.estaExpirada(FECHA_INTERMEDIA)).toBe(true);

      const expirada = new InvitacionEntity(
        ID_INVITACION,
        'expirada@academicos.udg.mx',
        'Usuario Expirado',
        Roles.CONTRALOR,
        ID_CENTRO_CUCEA,
        EstadoInvitacion.EXPIRADA,
        HASH_INICIAL,
        FECHA_CREACION,
        ID_JEFA,
        null,
        FECHA_CREACION,
      );
      expect(expirada.getEstado()).toBe(EstadoInvitacion.EXPIRADA);

      const aceptada = new InvitacionEntity(
        ID_INVITACION,
        'aceptada@academicos.udg.mx',
        'Usuario Aceptado',
        Roles.CONTRALOR,
        ID_CENTRO_CUCEA,
        EstadoInvitacion.ACEPTADA,
        HASH_INICIAL,
        FECHA_EXPIRACION,
        ID_JEFA,
        ID_USUARIO_CREADO,
        FECHA_CREACION,
        FECHA_INTERMEDIA,
      );
      expect(aceptada.estaAceptada()).toBe(true);

      const revocada = new InvitacionEntity(
        ID_INVITACION,
        'revocada@academicos.udg.mx',
        'Usuario Revocado',
        Roles.AUDITOR,
        null,
        EstadoInvitacion.REVOCADA,
        HASH_INICIAL,
        FECHA_EXPIRACION,
        ID_JEFA,
        null,
        FECHA_CREACION,
        null,
        FECHA_INTERMEDIA,
      );
      expect(revocada.estaRevocada()).toBe(true);
    });

    it('debe rechazar combinaciones inconsistentes de estado y metadatos', () => {
      const aceptadaSinUsuario = capturarReglaNegocioException(
        () =>
          new InvitacionEntity(
            ID_INVITACION,
            'a@academicos.udg.mx',
            'Usuario Prueba',
            Roles.AUDITOR,
            null,
            EstadoInvitacion.ACEPTADA,
            HASH_INICIAL,
            FECHA_EXPIRACION,
            ID_JEFA,
            null,
            FECHA_CREACION,
            FECHA_INTERMEDIA,
          ),
      );
      expect(aceptadaSinUsuario.codigoViolado).toBe(
        CodigoDeViolacion.ESTADO_INVALIDO,
      );

      const jefaConCentro = capturarReglaNegocioException(
        () =>
          new InvitacionEntity(
            ID_INVITACION,
            'j@academicos.udg.mx',
            'Jefa Prueba',
            Roles.JEFA,
            ID_CENTRO_CUCEA,
            EstadoInvitacion.PENDIENTE,
            HASH_INICIAL,
            FECHA_EXPIRACION,
            ID_CG,
            null,
            FECHA_CREACION,
          ),
      );
      expect(jefaConCentro.codigoViolado).toBe(
        CodigoDeViolacion.DATOS_INSUFICIENTES,
      );
    });

    it('debe devolver copias defensivas de Date para garantizar inmutabilidad', () => {
      const invitacion = crearInvitacionPendiente();
      const fechaExterna = invitacion.getExpiraEn();
      fechaExterna.setFullYear(2099);

      expect(invitacion.getExpiraEn().toISOString()).toBe(
        FECHA_EXPIRACION.toISOString(),
      );
    });
  });

  describe('reenviar', () => {
    it('debe rotar tokenHash y extender expiración devolviendo nueva instancia sin mutar la original', () => {
      const original = crearInvitacionPendiente();
      const reenviada = original.reenviar({
        nuevoTokenHash: HASH_ROTADO,
        nuevaExpiracion: FECHA_NUEVA_EXP,
        ahora: FECHA_INTERMEDIA,
      });

      expect(original.getTokenHash()).toBe(HASH_INICIAL);
      expect(original.getExpiraEn().toISOString()).toBe(
        FECHA_EXPIRACION.toISOString(),
      );

      expect(reenviada.getTokenHash()).toBe(HASH_ROTADO);
      expect(reenviada.getExpiraEn().toISOString()).toBe(
        FECHA_NUEVA_EXP.toISOString(),
      );
      expect(reenviada.getEstado()).toBe(EstadoInvitacion.PENDIENTE);
    });

    it('debe rechazar reenvío con mismo hash o expiración no futura', () => {
      const invitacion = crearInvitacionPendiente();

      const mismoHash = capturarReglaNegocioException(() =>
        invitacion.reenviar({
          nuevoTokenHash: HASH_INICIAL,
          nuevaExpiracion: FECHA_NUEVA_EXP,
          ahora: FECHA_INTERMEDIA,
        }),
      );
      expect(mismoHash.codigoViolado).toBe(CodigoDeViolacion.ESTADO_INVALIDO);

      const fechaPasada = capturarReglaNegocioException(() =>
        invitacion.reenviar({
          nuevoTokenHash: HASH_ROTADO,
          nuevaExpiracion: FECHA_INTERMEDIA,
          ahora: FECHA_INTERMEDIA,
        }),
      );
      expect(fechaPasada.codigoViolado).toBe(CodigoDeViolacion.FECHA_INVALIDA);
    });

    it('debe rechazar reenvío si la invitación PENDIENTE ya expiró o está en estado terminal', () => {
      const invitacion = crearInvitacionPendiente();

      const expiradaPendiente = capturarReglaNegocioException(() =>
        invitacion.reenviar({
          nuevoTokenHash: HASH_ROTADO,
          nuevaExpiracion: new Date('2026-12-30T00:00:00.000Z'),
          ahora: FECHA_DESPUES_EXP,
        }),
      );
      expect(expiradaPendiente.codigoViolado).toBe(
        CodigoDeViolacion.ESTADO_INVALIDO,
      );

      const revocada = invitacion.revocar(FECHA_INTERMEDIA);
      const errRevocada = capturarReglaNegocioException(() =>
        revocada.reenviar({
          nuevoTokenHash: HASH_ROTADO,
          nuevaExpiracion: FECHA_NUEVA_EXP,
          ahora: FECHA_INTERMEDIA,
        }),
      );
      expect(errRevocada.codigoViolado).toBe(CodigoDeViolacion.ESTADO_INVALIDO);

      const aceptada = invitacion.aceptar({
        usuarioCreadoId: ID_USUARIO_CREADO,
        ahora: FECHA_INTERMEDIA,
      });
      const errAceptada = capturarReglaNegocioException(() =>
        aceptada.reenviar({
          nuevoTokenHash: HASH_ROTADO,
          nuevaExpiracion: FECHA_NUEVA_EXP,
          ahora: FECHA_INTERMEDIA,
        }),
      );
      expect(errAceptada.codigoViolado).toBe(CodigoDeViolacion.ESTADO_INVALIDO);
    });
  });

  describe('revocar', () => {
    it('debe revocar invitaciones PENDIENTE vigentes o ya vencidas antes del GC', () => {
      const invitacion = crearInvitacionPendiente();

      const revocadaVigente = invitacion.revocar(FECHA_INTERMEDIA);
      expect(revocadaVigente.estaRevocada()).toBe(true);
      expect(revocadaVigente.getFechaRevocacion()?.toISOString()).toBe(
        FECHA_INTERMEDIA.toISOString(),
      );
      expect(invitacion.estaPendiente()).toBe(true);

      const revocadaVencida = invitacion.revocar(FECHA_DESPUES_EXP);
      expect(revocadaVencida.estaRevocada()).toBe(true);
      expect(revocadaVencida.getFechaRevocacion()?.toISOString()).toBe(
        FECHA_DESPUES_EXP.toISOString(),
      );
    });

    it('debe rechazar revocar invitaciones en estados terminales', () => {
      const invitacion = crearInvitacionPendiente();
      const aceptada = invitacion.aceptar({
        usuarioCreadoId: ID_USUARIO_CREADO,
        ahora: FECHA_INTERMEDIA,
      });
      const revocada = invitacion.revocar(FECHA_INTERMEDIA);
      const expirada = invitacion.marcarExpirada(FECHA_DESPUES_EXP);

      for (const terminal of [aceptada, revocada, expirada]) {
        const error = capturarReglaNegocioException(() =>
          terminal.revocar(FECHA_INTERMEDIA),
        );
        expect(error.codigoViolado).toBe(CodigoDeViolacion.ESTADO_INVALIDO);
      }
    });
  });

  describe('aceptar, validarVigenciaParaUso y marcarExpirada', () => {
    it('debe aceptar una invitación PENDIENTE vigente sin mutar la original', () => {
      const invitacion = crearInvitacionPendiente();
      expect(() =>
        invitacion.validarVigenciaParaUso(FECHA_INTERMEDIA),
      ).not.toThrow();

      const aceptada = invitacion.aceptar({
        usuarioCreadoId: ID_USUARIO_CREADO,
        ahora: FECHA_INTERMEDIA,
      });

      expect(invitacion.estaPendiente()).toBe(true);
      expect(aceptada.estaAceptada()).toBe(true);
      expect(aceptada.getUsuarioCreadoId()).toBe(ID_USUARIO_CREADO);
      expect(aceptada.getFechaAceptacion()?.toISOString()).toBe(
        FECHA_INTERMEDIA.toISOString(),
      );
    });

    it('debe rechazar aceptar o validar si está expirada, revocada o ya aceptada (TOKEN_INVALIDO_O_EXPIRADO)', () => {
      const invitacion = crearInvitacionPendiente();
      const revocada = invitacion.revocar(FECHA_INTERMEDIA);
      const aceptada = invitacion.aceptar({
        usuarioCreadoId: ID_USUARIO_CREADO,
        ahora: FECHA_INTERMEDIA,
      });
      const expirada = invitacion.marcarExpirada(FECHA_DESPUES_EXP);

      const vencidaAlAceptar = capturarReglaNegocioException(() =>
        invitacion.aceptar({
          usuarioCreadoId: ID_USUARIO_CREADO,
          ahora: FECHA_EXPIRACION,
        }),
      );
      expect(vencidaAlAceptar.codigoViolado).toBe(
        CodigoDeViolacion.TOKEN_INVALIDO_O_EXPIRADO,
      );

      for (const noUsable of [revocada, aceptada, expirada]) {
        const errValidar = capturarReglaNegocioException(() =>
          noUsable.validarVigenciaParaUso(FECHA_INTERMEDIA),
        );
        expect(errValidar.codigoViolado).toBe(
          CodigoDeViolacion.TOKEN_INVALIDO_O_EXPIRADO,
        );

        const errAceptar = capturarReglaNegocioException(() =>
          noUsable.aceptar({
            usuarioCreadoId: ID_USUARIO_CREADO,
            ahora: FECHA_INTERMEDIA,
          }),
        );
        expect(errAceptar.codigoViolado).toBe(
          CodigoDeViolacion.TOKEN_INVALIDO_O_EXPIRADO,
        );
      }
    });

    it('debe exigir usuarioCreadoId no vacío al aceptar', () => {
      const invitacion = crearInvitacionPendiente();
      const error = capturarReglaNegocioException(() =>
        invitacion.aceptar({
          usuarioCreadoId: '   ',
          ahora: FECHA_INTERMEDIA,
        }),
      );
      expect(error.codigoViolado).toBe(CodigoDeViolacion.DATOS_INSUFICIENTES);
    });

    it('debe marcar como EXPIRADA solo cuando está PENDIENTE y venció su fecha', () => {
      const invitacion = crearInvitacionPendiente();

      const vigente = capturarReglaNegocioException(() =>
        invitacion.marcarExpirada(FECHA_INTERMEDIA),
      );
      expect(vigente.codigoViolado).toBe(CodigoDeViolacion.FECHA_INVALIDA);

      const expirada = invitacion.marcarExpirada(FECHA_EXPIRACION);
      expect(expirada.getEstado()).toBe(EstadoInvitacion.EXPIRADA);

      const dobleExpiracion = capturarReglaNegocioException(() =>
        expirada.marcarExpirada(FECHA_DESPUES_EXP),
      );
      expect(dobleExpiracion.codigoViolado).toBe(
        CodigoDeViolacion.ESTADO_INVALIDO,
      );
    });
  });
});
