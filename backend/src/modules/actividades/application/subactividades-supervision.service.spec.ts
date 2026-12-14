import { Test, TestingModule } from '@nestjs/testing';
import type { IUnitOfWork } from '@core/interfaces/unit-of-work.interface';
import { UNIT_OF_WORK_TOKEN } from '@core/interfaces/unit-of-work.interface';
import type { SesionUsuario } from '@core/interfaces/sesion-usuario.interface';
import { EntregaSubActividadEntity } from '@domain/actividad/entrega-subactividad.entity';
import { EstadosActividades } from '@domain/actividad/estados-actividades.enum';
import { EstadosDictamen } from '@domain/actividad/estados-dictamen.enum';
import { EstadosSolvencia } from '@domain/actividad/estados-solvencia.enum';
import { ObservacionEntity } from '@domain/actividad/observacion.entity';
import { SubactividadEntity } from '@domain/actividad/subactividad.entity';
import { TipoSubActividad } from '@domain/actividad/tipos-de-actividades.enum';
import { CodigoDeViolacion } from '@domain/codigos/codigo-violado.enum';
import { ReglaNegocioException } from '@domain/excepciones/regla-negocio.exception';
import { EstadosPoa } from '@domain/poa/estados-poa.enum';
import { crearActor } from '@domain/roles/actor.factory';
import { Roles } from '@domain/roles/roles.enum';
import { TransactionHandle } from '@domain/shared/transaction.interface';
import { DictaminarAutorizacionRequestDto } from '../dto/request/dictaminar-autorizacion.request.dto';
import { DictaminarDevolucionRequestDto } from '../dto/request/dictaminar-devolucion.request.dto';
import { VistaSupervisionRaw } from './ports/results/subactividad-vista-supervision.result';
import { SUBACTIVIDADES_SUPERVISION_QUERY_REPOSITORY_TOKEN } from './ports/subactividad-supervision-query.repository.interface';
import { SUBACTIVIDAD_SUPERVISION_REPOSITORY_TOKEN } from './ports/subactividad-supervision.repository.interface';
import { SubactividadesSupervisionService } from './subactividades-supervision.service';

const SUBACTIVIDAD_ID = '3fa85f64-5717-4562-b3fc-2c963f66afa6';
const ACTIVIDAD_ID = 'a1b2c3d4-1111-4222-8333-444455556666';
const ENTREGA_V2_ID = 'e2222222-aaaa-4bbb-8ccc-dddddddddddd';
const ENTREGA_V3_ID = 'e3333333-aaaa-4bbb-8ccc-dddddddddddd';
const JEFA_1_ID = '22222222-2222-4222-8222-222222222222';
const JEFA_2_ID = '33333333-3333-4333-8333-333333333333';
const CONTRALOR_ID = '11111111-1111-4111-8111-111111111111';

function crearSesion(rol: Roles, usuarioId: string): SesionUsuario {
  return {
    usuario_id: usuarioId,
    perfil_id: `perfil-${usuarioId}`,
    rol,
    actor: crearActor(rol),
  };
}

function crearSubactividad(params: {
  estado?: EstadosActividades;
  tipo?: TipoSubActividad;
  anioFiscal?: number;
  ultimaVersionEntrega?: number;
  idUsuarioJefa?: string;
}): SubactividadEntity {
  const entity = new SubactividadEntity(
    SUBACTIVIDAD_ID,
    '05.1',
    'Verificación de reportes de asistencia',
    params.estado ?? EstadosActividades.EN_REVISION,
    params.tipo ?? TipoSubActividad.AUDITORIA,
    new Date('2025-01-15T00:00:00.000Z'),
    new Date('2025-12-15T00:00:00.000Z'),
    new Date('2025-12-20T16:00:00.000Z'),
    null,
    null,
    params.anioFiscal ?? 2025,
  );

  entity.inyectarContextoEjecucion({
    poaEstado: EstadosPoa.AUTORIZADA,
    idUsuarioContralor: CONTRALOR_ID,
    idUsuarioJefa: params.idUsuarioJefa ?? JEFA_1_ID,
    auditoresUsuariosIds: [],
    centroClave: 'CUCEI',
    anioFiscal: params.anioFiscal ?? 2025,
    ultimaVersionEntrega: params.ultimaVersionEntrega ?? 3,
  });

  return entity;
}

describe('SubactividadesSupervisionService', () => {
  let service: SubactividadesSupervisionService;
  let supervisionRepository: {
    obtenerPorIdConContexto: jest.Mock;
    obtenerContextoDictamen: jest.Mock;
    guardarDictamen: jest.Mock;
  };
  let supervisionQueryRepository: {
    obtenerVistaSupervision: jest.Mock;
  };
  let ejecutarTransaccionMock: jest.Mock;
  let unitOfWork: IUnitOfWork;

  const sesionJefa1 = crearSesion(Roles.JEFA, JEFA_1_ID);
  const sesionJefa2 = crearSesion(Roles.JEFA, JEFA_2_ID);
  const sesionContralor = crearSesion(Roles.CONTRALOR, CONTRALOR_ID);

  beforeEach(async () => {
    supervisionRepository = {
      obtenerPorIdConContexto: jest.fn(),
      obtenerContextoDictamen: jest.fn(),
      guardarDictamen: jest.fn(),
    };

    supervisionQueryRepository = {
      obtenerVistaSupervision: jest.fn(),
    };

    ejecutarTransaccionMock = jest.fn(
      <T>(fn: (tx: TransactionHandle) => Promise<T>) => fn({}),
    );
    unitOfWork = {
      ejecutarTransaccion: ejecutarTransaccionMock,
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SubactividadesSupervisionService,
        {
          provide: SUBACTIVIDAD_SUPERVISION_REPOSITORY_TOKEN,
          useValue: supervisionRepository,
        },
        {
          provide: SUBACTIVIDADES_SUPERVISION_QUERY_REPOSITORY_TOKEN,
          useValue: supervisionQueryRepository,
        },
        {
          provide: UNIT_OF_WORK_TOKEN,
          useValue: unitOfWork,
        },
      ],
    }).compile();

    service = module.get<SubactividadesSupervisionService>(
      SubactividadesSupervisionService,
    );
  });

  describe('getVistaSupervision', () => {
    it('debe habilitar permite_dictamen=true sin bloqueo por cambio de año y precargar observaciones acumuladas', async () => {
      const subactividadRezago = crearSubactividad({
        estado: EstadosActividades.EN_REVISION,
        anioFiscal: 2025,
        ultimaVersionEntrega: 3,
      });

      const raw: VistaSupervisionRaw = {
        actividadId: ACTIVIDAD_ID,
        actividadFolio: '05',
        actividadTitulo: 'Control de Asistencias',
        folio: '05.1',
        titulo: 'Verificación de reportes de asistencia',
        tipo: TipoSubActividad.AUDITORIA,
        estadoActual: EstadosActividades.EN_REVISION,
        esRezago: true,
        centroId: 'c1111111-2222-4333-8444-555566667777',
        centroClave: 'CUCEI',
        centroNombre: 'Centro Universitario de Ciencias Exactas e Ingenierías',
        contralorNombre: 'Lic. Carlos Mendoza Ruiz',
        fechaInicio: new Date('2025-01-15T00:00:00.000Z'),
        fechaTermino: new Date('2025-12-15T00:00:00.000Z'),
        duracionEstimadaSemanas: 5,
        poaEstado: EstadosPoa.AUTORIZADA,
        poaAnioFiscal: 2025,
        versionActual: 3,
        entregaActual: {
          entrega_id: ENTREGA_V3_ID,
          version: 3,
          estado_dictamen: EstadosDictamen.EN_REVISION,
          fecha_envio: new Date('2025-12-20T16:00:00.000Z'),
          fecha_dictamen: null,
          comentarios_entrega: 'Se envían correcciones.',
          comentario_dictamen: null,
          autorizada_con_pendientes: false,
          dictaminado_por: null,
          evidencias: [
            {
              id: 'f1111111-aaaa-4bbb-8ccc-111111111111',
              nombre_original: 'firmas.pdf',
              peso_bytes: 2516582,
              tipo_mime: 'application/pdf',
              fecha_creacion: new Date('2025-12-20T15:55:00.000Z'),
            },
          ],
        },
        observacionesParaEvaluar: [
          {
            id: '0b111111-1111-4111-8111-111111111111',
            numero_secuencia: 1,
            descripcion: 'Portada institucional.',
            estado_solvencia: EstadosSolvencia.SOLVENTADA,
            version_origen: 1,
            version_solventada: 2,
          },
          {
            id: '0b222222-2222-4222-8222-222222222222',
            numero_secuencia: 2,
            descripcion: 'Faltan firmas autógrafas.',
            estado_solvencia: EstadosSolvencia.NO_SOLVENTADA,
            version_origen: 1,
            version_solventada: null,
          },
        ],
        historialVersiones: [
          {
            id: ENTREGA_V3_ID,
            version: 3,
            estado_dictamen: EstadosDictamen.EN_REVISION,
            fecha_envio: new Date('2025-12-20T16:00:00.000Z'),
            fecha_dictamen: null,
            autorizada_con_pendientes: false,
            total_observaciones: 0,
            total_evidencias: 1,
          },
          {
            id: ENTREGA_V2_ID,
            version: 2,
            estado_dictamen: EstadosDictamen.DEVUELTA_CON_OBSERVACIONES,
            fecha_envio: new Date('2025-12-10T10:00:00.000Z'),
            fecha_dictamen: new Date('2025-12-12T18:00:00.000Z'),
            autorizada_con_pendientes: false,
            total_observaciones: 2,
            total_evidencias: 1,
          },
        ],
      };

      supervisionRepository.obtenerPorIdConContexto.mockResolvedValue(
        subactividadRezago,
      );
      supervisionQueryRepository.obtenerVistaSupervision.mockResolvedValue(raw);

      const response = await service.getVistaSupervision({
        usuarioActual: sesionJefa1,
        subActividadId: SUBACTIVIDAD_ID,
      });

      expect(response.meta_cabecera.permite_dictamen).toBe(true);
      expect(response.meta_cabecera.es_rezago).toBe(true);
      expect(response.informacion_plantel.cierre_global_poa).toBe(
        '2025-12-31T23:59:59.000Z',
      );
      expect(response.siguiente_numero_secuencia).toBe(3);
      expect(response.observaciones_para_evaluar).toHaveLength(2);
      expect(response.observaciones_para_evaluar[0].es_arrastrada).toBe(true);
      expect(response.resumen_observaciones).toEqual({
        total: 2,
        solventadas: 1,
        parcialmente_solventadas: 0,
        no_solventadas: 1,
      });
      expect(
        response.entrega_actual?.evidencias[0].permite_previsualizacion,
      ).toBe(true);
    });

    it('debe manejar de forma segura 0 entregas (version_actual: 0, entrega_actual: null y resumen en 0)', async () => {
      const subactividadSinEntregas = crearSubactividad({
        estado: EstadosActividades.SIN_EMPEZAR,
        tipo: TipoSubActividad.REVISION,
        anioFiscal: 2026,
        ultimaVersionEntrega: 0,
      });

      const raw: VistaSupervisionRaw = {
        actividadId: ACTIVIDAD_ID,
        actividadFolio: '02',
        actividadTitulo: 'Revisión al Inventario',
        folio: '02.1',
        titulo: 'Verificación de resguardos',
        tipo: TipoSubActividad.REVISION,
        estadoActual: EstadosActividades.SIN_EMPEZAR,
        esRezago: false,
        centroId: 'c1111111-2222-4333-8444-555566667777',
        centroClave: 'CUCEI',
        centroNombre: 'Centro Universitario de Ciencias Exactas e Ingenierías',
        contralorNombre: 'Lic. Carlos Mendoza Ruiz',
        fechaInicio: new Date('2026-09-01T00:00:00.000Z'),
        fechaTermino: new Date('2026-11-30T00:00:00.000Z'),
        duracionEstimadaSemanas: 13,
        poaEstado: EstadosPoa.AUTORIZADA,
        poaAnioFiscal: 2026,
        versionActual: 0,
        entregaActual: null,
        observacionesParaEvaluar: [],
        historialVersiones: [],
      };

      supervisionRepository.obtenerPorIdConContexto.mockResolvedValue(
        subactividadSinEntregas,
      );
      supervisionQueryRepository.obtenerVistaSupervision.mockResolvedValue(raw);

      const response = await service.getVistaSupervision({
        usuarioActual: sesionJefa1,
        subActividadId: SUBACTIVIDAD_ID,
      });

      expect(response.meta_cabecera.version_actual).toBe(0);
      expect(response.meta_cabecera.permite_dictamen).toBe(false);
      expect(response.entrega_actual).toBeNull();
      expect(response.observaciones_para_evaluar).toEqual([]);
      expect(response.historial_versiones).toEqual([]);
      expect(response.siguiente_numero_secuencia).toBe(1);
      expect(response.resumen_observaciones).toEqual({
        total: 0,
        solventadas: 0,
        parcialmente_solventadas: 0,
        no_solventadas: 0,
      });
    });

    it('debe rechazar con ACCESO_DENEGADO (403) a otra Jefa y con ROL_INVALIDO (403) a Contralor', async () => {
      supervisionRepository.obtenerPorIdConContexto.mockResolvedValue(
        crearSubactividad({ idUsuarioJefa: JEFA_1_ID }),
      );

      await expect(
        service.getVistaSupervision({
          usuarioActual: sesionJefa2,
          subActividadId: SUBACTIVIDAD_ID,
        }),
      ).rejects.toThrow(ReglaNegocioException);

      try {
        await service.getVistaSupervision({
          usuarioActual: sesionJefa2,
          subActividadId: SUBACTIVIDAD_ID,
        });
      } catch (err) {
        expect((err as ReglaNegocioException).codigoViolado).toBe(
          CodigoDeViolacion.ACCESO_DENEGADO,
        );
      }

      try {
        await service.getVistaSupervision({
          usuarioActual: sesionContralor,
          subActividadId: SUBACTIVIDAD_ID,
        });
      } catch (err) {
        expect((err as ReglaNegocioException).codigoViolado).toBe(
          CodigoDeViolacion.ROL_INVALIDO,
        );
      }
    });
  });

  describe('devolverSubActividad y autorizarSubActividad', () => {
    it('debe persistir devolución vía UnitOfWork diferenciando arrastradas vs nuevas', async () => {
      const subActividad = crearSubactividad({
        tipo: TipoSubActividad.REVISION,
        ultimaVersionEntrega: 2,
      });
      const entregaV2 = new EntregaSubActividadEntity(
        ENTREGA_V2_ID,
        SUBACTIVIDAD_ID,
        2,
        EstadosDictamen.EN_REVISION,
        'Entrega V2',
      );
      const obsPrevia1 = new ObservacionEntity(
        '0b111111-1111-4111-8111-111111111111',
        'e1111111-aaaa-4bbb-8ccc-dddddddddddd',
        1,
        'Anexar copia del resguardo firmado.',
        EstadosSolvencia.NO_SOLVENTADA,
        1,
        null,
      );

      supervisionRepository.obtenerContextoDictamen.mockResolvedValue({
        actividadId: ACTIVIDAD_ID,
        subActividad,
        entregaActual: entregaV2,
        observacionesPrevias: [obsPrevia1],
      });
      supervisionRepository.guardarDictamen.mockResolvedValue({
        dictaminadoPor: {
          id: JEFA_1_ID,
          nombre_completo: 'Mtra. Elena Vázquez Morales',
        },
      });

      const dto = new DictaminarDevolucionRequestDto();
      dto.entrega_id = ENTREGA_V2_ID;
      dto.comentario_dictamen = 'Favor de atender la recomendación #2.';
      dto.observaciones_arrastradas = [
        {
          numero_secuencia: 1,
          descripcion: 'Anexar copia del resguardo firmado.',
          estado_solvencia: EstadosSolvencia.SOLVENTADA,
        },
      ];
      dto.nuevas_observaciones = [
        {
          descripcion: 'Unificar nomenclatura de inventario en el anexo.',
          estado_solvencia: EstadosSolvencia.NO_SOLVENTADA,
        },
      ];

      const response = await service.devolverSubActividad({
        usuarioActual: sesionJefa1,
        subActividadId: SUBACTIVIDAD_ID,
        dto,
      });

      expect(ejecutarTransaccionMock).toHaveBeenCalledTimes(1);
      expect(supervisionRepository.guardarDictamen).toHaveBeenCalledWith(
        expect.objectContaining({
          actividadId: ACTIVIDAD_ID,
          recalcularPorcentajeActividad: false,
        }),
        expect.anything(),
      );
      expect(response.estado_nuevo).toBe(EstadosActividades.DEVUELTA);
      expect(response.dictaminado_por.id).toBe(JEFA_1_ID);
      expect(response.observaciones[0].correlativo).toBe('Recomendación #1');
      expect(response.observaciones[0].es_arrastrada).toBe(true);
      expect(response.observaciones[1].correlativo).toBe('Recomendación #2');
      expect(response.observaciones[1].es_arrastrada).toBe(false);
      expect(response.mensaje).toContain('1 recomendación abierta');
    });

    it('debe autorizar con salvedades y devolver porcentaje_global_actividad recalculado', async () => {
      const subActividad = crearSubactividad({
        tipo: TipoSubActividad.AUDITORIA,
        ultimaVersionEntrega: 3,
      });
      const entregaV3 = new EntregaSubActividadEntity(
        ENTREGA_V3_ID,
        SUBACTIVIDAD_ID,
        3,
        EstadosDictamen.EN_REVISION,
        'Entrega V3',
      );
      const obsPrevia = new ObservacionEntity(
        '0b111111-1111-4111-8111-111111111111',
        ENTREGA_V2_ID,
        1,
        'Sello físico pendiente de coordinación.',
        EstadosSolvencia.PARCIALMENTE_SOLVENTADA,
        1,
        null,
      );

      supervisionRepository.obtenerContextoDictamen.mockResolvedValue({
        actividadId: ACTIVIDAD_ID,
        subActividad,
        entregaActual: entregaV3,
        observacionesPrevias: [obsPrevia],
      });
      supervisionRepository.guardarDictamen.mockResolvedValue({
        dictaminadoPor: {
          id: JEFA_1_ID,
          nombre_completo: 'Mtra. Elena Vázquez Morales',
        },
        porcentajeGlobalActividad: 50,
      });

      const dto = new DictaminarAutorizacionRequestDto();
      dto.entrega_id = ENTREGA_V3_ID;
      dto.forzar_autorizacion_con_pendientes = true;
      dto.comentario_dictamen =
        'Se autoriza el cierre por término del ejercicio fiscal.';
      dto.observaciones_arrastradas = [
        {
          numero_secuencia: 1,
          descripcion: 'Sello físico pendiente de coordinación.',
          estado_solvencia: EstadosSolvencia.PARCIALMENTE_SOLVENTADA,
        },
      ];
      dto.nuevas_observaciones = [];

      const response = await service.autorizarSubActividad({
        usuarioActual: sesionJefa1,
        subActividadId: SUBACTIVIDAD_ID,
        dto,
      });

      expect(supervisionRepository.guardarDictamen).toHaveBeenCalledWith(
        expect.objectContaining({
          actividadId: ACTIVIDAD_ID,
          recalcularPorcentajeActividad: true,
        }),
        expect.anything(),
      );
      expect(response.estado_nuevo).toBe(EstadosActividades.CONCLUIDA);
      expect(response.autorizada_con_pendientes).toBe(true);
      expect(response.porcentaje_global_actividad).toBe(50);
      expect(response.mensaje).toContain('con salvedades');
    });
  });
});
