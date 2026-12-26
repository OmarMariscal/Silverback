import { ContextoSeguridadUsuario } from '@core/interfaces/contexto-seguridad-usuario.interface';
import { Roles } from '@domain/roles/roles.enum';
import { Prisma, RolUsuario } from '@prisma/client';
import { PrismaService } from './prisma.service';
import { ScopeSeguridadPrisma } from './scope-seguridad.prisma';

describe('ScopeSeguridadPrisma', () => {
  let queryRawMock: jest.Mock;
  let scope: ScopeSeguridadPrisma;

  beforeEach(() => {
    queryRawMock = jest.fn();
    const prismaMock = {
      $queryRaw: queryRawMock,
    } as unknown as PrismaService;
    scope = new ScopeSeguridadPrisma(prismaMock);
  });

  const ctxContralorGeneral: ContextoSeguridadUsuario = {
    usuarioId: 'cg-user-1',
    rol: Roles.CONTRALOR_GENERAL,
    centroId: null,
    perfilId: null,
  };

  const ctxJefa: ContextoSeguridadUsuario = {
    usuarioId: 'jefa-user-1',
    rol: Roles.JEFA,
    centroId: null,
    perfilId: 'jefa-perfil-1',
  };

  const ctxContralor: ContextoSeguridadUsuario = {
    usuarioId: 'contralor-user-1',
    rol: Roles.CONTRALOR,
    centroId: 'centro-cucei',
    perfilId: 'contralor-perfil-1',
  };

  const ctxContralorSinCentro: ContextoSeguridadUsuario = {
    usuarioId: 'contralor-user-2',
    rol: Roles.CONTRALOR,
    centroId: null,
    perfilId: 'contralor-perfil-2',
  };

  const ctxAuditor: ContextoSeguridadUsuario = {
    usuarioId: 'auditor-user-1',
    rol: Roles.AUDITOR,
    centroId: 'centro-cucei',
    perfilId: 'auditor-perfil-1',
  };

  const ctxAuditorSinCentro: ContextoSeguridadUsuario = {
    usuarioId: 'auditor-user-2',
    rol: Roles.AUDITOR,
    centroId: null,
    perfilId: 'auditor-perfil-2',
  };

  describe('whereCentroPermitido', () => {
    it('permite acceso global para CONTRALOR_GENERAL', () => {
      expect(scope.whereCentroPermitido(ctxContralorGeneral)).toEqual({});
    });

    it('filtra por jefa.usuario_id para JEFA', () => {
      expect(scope.whereCentroPermitido(ctxJefa)).toEqual({
        jefa: { usuario_id: 'jefa-user-1' },
      });
    });

    it('filtra por centroId vigente para CONTRALOR y AUDITOR', () => {
      expect(scope.whereCentroPermitido(ctxContralor)).toEqual({
        id: 'centro-cucei',
      });
      expect(scope.whereCentroPermitido(ctxAuditor)).toEqual({
        id: 'centro-cucei',
      });
    });

    it('falla cerrado cuando CONTRALOR o AUDITOR no tienen centro', () => {
      expect(scope.whereCentroPermitido(ctxContralorSinCentro)).toEqual({
        id: { in: [] },
      });
      expect(scope.whereCentroPermitido(ctxAuditorSinCentro)).toEqual({
        id: { in: [] },
      });
    });
  });

  describe('wherePoaPermitido', () => {
    it('permite acceso global para CONTRALOR_GENERAL', () => {
      expect(scope.wherePoaPermitido(ctxContralorGeneral)).toEqual({});
    });

    it('filtra por centro.jefa.usuario_id para JEFA', () => {
      expect(scope.wherePoaPermitido(ctxJefa)).toEqual({
        centro: { jefa: { usuario_id: 'jefa-user-1' } },
      });
    });

    it('filtra por centro_id para CONTRALOR', () => {
      expect(scope.wherePoaPermitido(ctxContralor)).toEqual({
        centro_id: 'centro-cucei',
      });
    });

    it('exige centro_id y asignación en ActividadAuditor para AUDITOR', () => {
      expect(scope.wherePoaPermitido(ctxAuditor)).toEqual({
        centro_id: 'centro-cucei',
        actividades: {
          some: {
            auditores: {
              some: { auditor: { usuario_id: 'auditor-user-1' } },
            },
          },
        },
      });
    });

    it('falla cerrado cuando CONTRALOR o AUDITOR no tienen centro', () => {
      expect(scope.wherePoaPermitido(ctxContralorSinCentro)).toEqual({
        id: { in: [] },
      });
      expect(scope.wherePoaPermitido(ctxAuditorSinCentro)).toEqual({
        id: { in: [] },
      });
    });
  });

  describe('whereActividadPermitida', () => {
    it('permite acceso global para CONTRALOR_GENERAL', () => {
      expect(scope.whereActividadPermitida(ctxContralorGeneral)).toEqual({});
    });

    it('filtra por poa.centro.jefa.usuario_id para JEFA', () => {
      expect(scope.whereActividadPermitida(ctxJefa)).toEqual({
        poa: { centro: { jefa: { usuario_id: 'jefa-user-1' } } },
      });
    });

    it('filtra por poa.centro_id para CONTRALOR', () => {
      expect(scope.whereActividadPermitida(ctxContralor)).toEqual({
        poa: { centro_id: 'centro-cucei' },
      });
    });

    it('exige poa.centro_id y asignación en auditores para AUDITOR', () => {
      expect(scope.whereActividadPermitida(ctxAuditor)).toEqual({
        poa: { centro_id: 'centro-cucei' },
        auditores: {
          some: { auditor: { usuario_id: 'auditor-user-1' } },
        },
      });
    });

    it('falla cerrado cuando CONTRALOR o AUDITOR no tienen centro', () => {
      expect(scope.whereActividadPermitida(ctxContralorSinCentro)).toEqual({
        id: { in: [] },
      });
      expect(scope.whereActividadPermitida(ctxAuditorSinCentro)).toEqual({
        id: { in: [] },
      });
    });
  });

  describe('construirWherePersonalDeJefa', () => {
    it('incluye usuarios del último historial y restringe invitacion_origen a quienes no tienen historial', () => {
      const filtro = scope.construirWherePersonalDeJefa('jefa-user-1', [
        'user-sin-centro-1',
        'user-inactivo-2',
      ]);

      expect(filtro).toEqual({
        rol: { in: [RolUsuario.CONTRALOR, RolUsuario.AUDITOR] },
        OR: [
          { contralor: { centro: { jefa: { usuario_id: 'jefa-user-1' } } } },
          { auditor: { centro: { jefa: { usuario_id: 'jefa-user-1' } } } },
          {
            AND: [
              {
                OR: [
                  { contralor: { centro_id: null } },
                  { auditor: { centro_id: null } },
                ],
              },
              {
                OR: [
                  { id: { in: ['user-sin-centro-1', 'user-inactivo-2'] } },
                  {
                    AND: [
                      { historial_centros: { none: {} } },
                      {
                        invitacion_origen: {
                          invitado_por_usuario_id: 'jefa-user-1',
                        },
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      });
    });

    it('omite la cláusula id.in cuando no hay usuarios con último historial coincidente', () => {
      const filtro = scope.construirWherePersonalDeJefa('jefa-user-1', []);

      expect(filtro).toEqual({
        rol: { in: [RolUsuario.CONTRALOR, RolUsuario.AUDITOR] },
        OR: [
          { contralor: { centro: { jefa: { usuario_id: 'jefa-user-1' } } } },
          { auditor: { centro: { jefa: { usuario_id: 'jefa-user-1' } } } },
          {
            AND: [
              {
                OR: [
                  { contralor: { centro_id: null } },
                  { auditor: { centro_id: null } },
                ],
              },
              {
                OR: [
                  {
                    AND: [
                      { historial_centros: { none: {} } },
                      {
                        invitacion_origen: {
                          invitado_por_usuario_id: 'jefa-user-1',
                        },
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      });
    });
  });

  describe('wherePersonalDeJefa (async + DISTINCT ON parametrizado)', () => {
    it('consulta el último historial con SQL parametrizado y construye el where final', async () => {
      queryRawMock.mockResolvedValue([
        { usuario_id: 'user-ultimo-historial-1' },
      ]);

      const filtro = await scope.wherePersonalDeJefa('jefa-user-1');

      expect(queryRawMock).toHaveBeenCalledTimes(1);
      const llamadaSql = (queryRawMock.mock.calls[0] as [Prisma.Sql])[0];
      expect(llamadaSql.sql).toContain('DISTINCT ON (h.usuario_id)');
      expect(llamadaSql.values).toEqual(['jefa-user-1']);

      expect(filtro).toEqual(
        scope.construirWherePersonalDeJefa('jefa-user-1', [
          'user-ultimo-historial-1',
        ]),
      );
    });
  });
});
