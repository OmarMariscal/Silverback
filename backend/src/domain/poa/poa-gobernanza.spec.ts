import { ActividadEntity } from '@domain/actividad/actividad.entity';
import { CodigoDeViolacion } from '@domain/codigos/codigo-violado.enum';
import { ReglaNegocioException } from '@domain/excepciones/regla-negocio.exception';
import { crearActor } from '@domain/roles/actor.factory';
import { Roles } from '@domain/roles/roles.enum';
import { EstadosPoa } from './estados-poa.enum';
import { PoaEntity } from './poa.entity';

const CENTRO_A = 'centro-a-uuid';
const CENTRO_B = 'centro-b-uuid';
const USUARIO_CONTRALOR = 'usuario-contralor-uuid';
const USUARIO_AUDITOR = 'usuario-auditor-uuid';
const AUDITOR_PERFIL_ID = 'perfil-auditor-uuid';
const USUARIO_JEFA_1 = 'usuario-jefa-1-uuid';
const USUARIO_JEFA_2 = 'usuario-jefa-2-uuid';

describe('Gobernanza de Dominio — PoaEntity y ActividadEntity (BE-05)', () => {
  const actorContralor = crearActor(Roles.CONTRALOR);
  const actorJefa = crearActor(Roles.JEFA);

  it('PoaEntity valida tenencia de CONTRALOR por centroId (soporta rotación A ↔ B y sin centro)', () => {
    const poaA = new PoaEntity(
      'poa-a',
      2026,
      null,
      CENTRO_A,
      EstadosPoa.BORRADOR,
    );
    poaA.inyectarContextoDeSeguridad(USUARIO_JEFA_1);

    expect(() =>
      poaA.validarEdicion(actorContralor, USUARIO_CONTRALOR, CENTRO_A),
    ).not.toThrow();

    expect(() =>
      poaA.validarEdicion(actorContralor, USUARIO_CONTRALOR, CENTRO_B),
    ).toThrow(ReglaNegocioException);

    expect(() =>
      poaA.validarEdicion(actorContralor, USUARIO_CONTRALOR, null),
    ).toThrow(ReglaNegocioException);
  });

  it('PoaEntity permite a JEFA de jurisdicción dictaminar un POA de centro vacante (contralorId = null) y bloquea a otra Jefa', () => {
    const poaVacante = new PoaEntity(
      'poa-vacante',
      2026,
      null,
      CENTRO_A,
      EstadosPoa.EN_REVISION,
    );
    poaVacante.inyectarContextoDeSeguridad(USUARIO_JEFA_1);

    expect(() =>
      poaVacante.autorizar(actorJefa, USUARIO_JEFA_1, new Date()),
    ).not.toThrow();
    expect(poaVacante.getEstadosPoa()).toBe(EstadosPoa.AUTORIZADA);

    const poaOtro = new PoaEntity(
      'poa-otro',
      2026,
      null,
      CENTRO_B,
      EstadosPoa.EN_REVISION,
    );
    poaOtro.inyectarContextoDeSeguridad(USUARIO_JEFA_1);

    try {
      poaOtro.devolver(actorJefa, USUARIO_JEFA_2, 'Observación de prueba');
      fail('Debió lanzar ReglaNegocioException');
    } catch (error) {
      expect(error).toBeInstanceOf(ReglaNegocioException);
      expect((error as ReglaNegocioException).codigoViolado).toBe(
        CodigoDeViolacion.ROL_INVALIDO,
      );
    }
  });

  it('ActividadEntity valida modificación por centroId (CONTRALOR), idUsuarioJefaCentro (JEFA) y centroId + auditoresUsuariosIds (AUDITOR)', () => {
    const actividad = new ActividadEntity(
      'act-1',
      '01',
      'Actividad de prueba',
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      false,
      [AUDITOR_PERFIL_ID],
      [],
    );
    actividad.inyectarContextoDeSeguridad(
      EstadosPoa.BORRADOR,
      CENTRO_A,
      USUARIO_JEFA_1,
      2026,
      [USUARIO_AUDITOR],
    );

    expect(
      actividad.puedeSerModificadaPor(
        Roles.CONTRALOR,
        USUARIO_CONTRALOR,
        CENTRO_A,
      ),
    ).toBe(true);
    expect(
      actividad.puedeSerModificadaPor(
        Roles.CONTRALOR,
        USUARIO_CONTRALOR,
        CENTRO_B,
      ),
    ).toBe(false);

    expect(actividad.puedeSerModificadaPor(Roles.JEFA, USUARIO_JEFA_1)).toBe(
      true,
    );
    expect(actividad.puedeSerModificadaPor(Roles.JEFA, USUARIO_JEFA_2)).toBe(
      false,
    );

    expect(
      actividad.puedeSerModificadaPor(Roles.AUDITOR, USUARIO_AUDITOR, CENTRO_A),
    ).toBe(true);
    expect(
      actividad.puedeSerModificadaPor(Roles.AUDITOR, AUDITOR_PERFIL_ID, CENTRO_A),
    ).toBe(false);
    expect(
      actividad.puedeSerModificadaPor(Roles.AUDITOR, USUARIO_AUDITOR, CENTRO_B),
    ).toBe(false);
  });
});
