import { CodigoDeViolacion } from '@domain/codigos/codigo-violado.enum';
import { ReglaNegocioException } from '@domain/excepciones/regla-negocio.exception';
import { EstadosPoa } from '@domain/poa/estados-poa.enum';
import { crearActor } from '@domain/roles/actor.factory';
import { Roles } from '@domain/roles/roles.enum';
import { EntregaSubActividadEntity } from './entrega-subactividad.entity';
import { EstadosActividades } from './estados-actividades.enum';
import { EstadosDictamen } from './estados-dictamen.enum';
import { EstadosSolvencia } from './estados-solvencia.enum';
import { ContextoEjecucionSubActividad } from './interfaces/contexto-ejecucion-subactividad.interface';
import { ObservacionEntity } from './observacion.entity';
import { SubactividadEntity } from './subactividad.entity';
import { TipoSubActividad } from './tipos-de-actividades.enum';

const ID_SUBACTIVIDAD = '3fa85f64-5717-4562-b3fc-2c963f66afa6';
const ID_CONTRALOR = '11111111-1111-4111-8111-111111111111';
const ID_CENTRO_CUCEI = 'centro-cucei-uuid';
const ID_CENTRO_CUCS = 'centro-cucs-uuid';
const ID_AUDITOR_USUARIO = '44444444-4444-4444-8444-444444444444';
const ID_JEFA_1 = '22222222-2222-4222-8222-222222222222';
const ID_JEFA_2 = '33333333-3333-4333-8333-333333333333';
const ID_ENTREGA_V1 = 'e1111111-aaaa-4bbb-8ccc-dddddddddddd';
const ID_ENTREGA_V2 = 'e2222222-aaaa-4bbb-8ccc-dddddddddddd';
const ID_ENTREGA_V3 = 'e3333333-aaaa-4bbb-8ccc-dddddddddddd';

const FECHA_INICIO = new Date('2026-01-15T00:00:00.000Z');
const FECHA_TERMINO = new Date('2026-02-15T00:00:00.000Z');
const FECHA_ENVIO = new Date('2026-10-14T16:15:00.000Z');
const FECHA_DICTAMEN = new Date('2026-10-15T18:30:00.000Z');

function crearSubactividadEnRevision(
  contextoOverrides: Partial<ContextoEjecucionSubActividad> = {},
): SubactividadEntity {
  const subactividad = new SubactividadEntity(
    ID_SUBACTIVIDAD,
    '05.1',
    'Verificación de reportes de asistencia en formato físico y digital',
    EstadosActividades.EN_REVISION,
    TipoSubActividad.AUDITORIA,
    FECHA_INICIO,
    FECHA_TERMINO,
    FECHA_ENVIO,
    null,
    null,
    2026,
  );

  subactividad.inyectarContextoEjecucion({
    poaEstado: EstadosPoa.AUTORIZADA,
    centroId: ID_CENTRO_CUCEI,
    idUsuarioJefa: ID_JEFA_1,
    auditoresUsuariosIds: [],
    centroClave: 'CUCEI',
    anioFiscal: 2026,
    ultimaVersionEntrega: 3,
    ...contextoOverrides,
  });

  return subactividad;
}

function crearEntrega(params: {
  id?: string;
  version?: number;
  estadoDictamen?: EstadosDictamen;
  observaciones?: ObservacionEntity[];
}): EntregaSubActividadEntity {
  return new EntregaSubActividadEntity(
    params.id ?? ID_ENTREGA_V3,
    ID_SUBACTIVIDAD,
    params.version ?? 3,
    params.estadoDictamen ?? EstadosDictamen.EN_REVISION,
    'Entrega de evidencias del periodo.',
    FECHA_ENVIO,
    null,
    null,
    false,
    null,
    params.observaciones ?? [],
  );
}

function crearObservacionPrevia(params: {
  id: string;
  entregaId?: string;
  numeroSecuencia: number;
  descripcion: string;
  estadoSolvencia: EstadosSolvencia;
  versionOrigen: number;
  versionSolventada: number | null;
}): ObservacionEntity {
  return new ObservacionEntity(
    params.id,
    params.entregaId ?? ID_ENTREGA_V2,
    params.numeroSecuencia,
    params.descripcion,
    params.estadoSolvencia,
    params.versionOrigen,
    params.versionSolventada,
  );
}

function crearGeneradorIdDeterminista(prefijo = 'obs-snapshot'): () => string {
  let secuencia = 0;
  return () => {
    secuencia += 1;
    return `${prefijo}-${secuencia}`;
  };
}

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

  throw new Error(
    'Se esperaba que la operación lanzara ReglaNegocioException.',
  );
}

describe('SubactividadEntity — Dictamen Acumulativo y Aislamiento (Nivel 1)', () => {
  const actorJefa1 = crearActor(Roles.JEFA);
  const actorJefa2 = crearActor(Roles.JEFA);

  it('1. debe devolver exitosamente en V3 arrastrando 3 observaciones y creando la #4 sin mutar previas', () => {
    const subactividad = crearSubactividadEnRevision({
      ultimaVersionEntrega: 3,
    });
    const entregaV3 = crearEntrega({ id: ID_ENTREGA_V3, version: 3 });

    const obsPrevia1 = crearObservacionPrevia({
      id: 'obs-v2-1',
      numeroSecuencia: 1,
      descripcion: 'Falta incluir la portada institucional firmada.',
      estadoSolvencia: EstadosSolvencia.SOLVENTADA,
      versionOrigen: 1,
      versionSolventada: 2,
    });
    const obsPrevia2 = crearObservacionPrevia({
      id: 'obs-v2-2',
      numeroSecuencia: 2,
      descripcion: 'No se adjuntaron firmas del departamento.',
      estadoSolvencia: EstadosSolvencia.NO_SOLVENTADA,
      versionOrigen: 1,
      versionSolventada: null,
    });
    const obsPrevia3 = crearObservacionPrevia({
      id: 'obs-v2-3',
      numeroSecuencia: 3,
      descripcion: 'Las fechas de corte en Excel no coinciden.',
      estadoSolvencia: EstadosSolvencia.PARCIALMENTE_SOLVENTADA,
      versionOrigen: 2,
      versionSolventada: null,
    });

    const resultado = subactividad.dictaminarDevolucion(actorJefa1, ID_JEFA_1, {
      entregaIdSolicitada: ID_ENTREGA_V3,
      entregaActual: entregaV3,
      observacionesPrevias: [obsPrevia1, obsPrevia2, obsPrevia3],
      observacionesArrastradas: [
        {
          numeroSecuencia: 1,
          descripcion: 'Falta incluir la portada institucional firmada.',
          estadoSolvencia: EstadosSolvencia.SOLVENTADA,
        },
        {
          numeroSecuencia: 2,
          descripcion: 'Se adjuntaron firmas pero falta sello de coordinación.',
          estadoSolvencia: EstadosSolvencia.PARCIALMENTE_SOLVENTADA,
        },
        {
          numeroSecuencia: 3,
          descripcion: 'Fechas de corte corregidas adecuadamente.',
          estadoSolvencia: EstadosSolvencia.SOLVENTADA,
        },
      ],
      nuevasObservaciones: [
        {
          descripcion: 'Discrepancia en nombres de docentes en hoja 2.',
          estadoSolvencia: EstadosSolvencia.NO_SOLVENTADA,
        },
      ],
      comentarioDictamen: 'Favor de atender los hallazgos pendientes.',
      fechaDictamen: FECHA_DICTAMEN,
      generadorId: crearGeneradorIdDeterminista('obs-v3'),
    });

    expect(resultado.estadoAnterior).toBe(EstadosActividades.EN_REVISION);
    expect(resultado.estadoNuevo).toBe(EstadosActividades.DEVUELTA);
    expect(subactividad.getEstado()).toBe(EstadosActividades.DEVUELTA);
    expect(resultado.autorizadaConPendientes).toBe(false);
    expect(subactividad.getObservaciones()).toBeNull();

    expect(entregaV3.getEstadoDictamen()).toBe(
      EstadosDictamen.DEVUELTA_CON_OBSERVACIONES,
    );
    expect(entregaV3.getDictaminadoPorUsuarioId()).toBe(ID_JEFA_1);
    expect(entregaV3.getFechaDictamen()).toEqual(FECHA_DICTAMEN);
    expect(entregaV3.getComentarioDictamen()).toBe(
      'Favor de atender los hallazgos pendientes.',
    );

    expect(resultado.observacionesSnapshot).toHaveLength(4);
    expect(entregaV3.getObservaciones()).toHaveLength(4);
    expect(resultado.resumenObservaciones).toEqual({
      total: 4,
      solventadas: 2,
      parcialmenteSolventadas: 1,
      noSolventadas: 1,
    });

    const [obs1, obs2, obs3, obs4] = resultado.observacionesSnapshot;
    expect(obs1.getNumeroSecuencia()).toBe(1);
    expect(obs1.getVersionOrigen()).toBe(1);
    expect(obs1.getVersionSolventada()).toBe(2);

    expect(obs2.getNumeroSecuencia()).toBe(2);
    expect(obs2.getEstadoSolvencia()).toBe(
      EstadosSolvencia.PARCIALMENTE_SOLVENTADA,
    );
    expect(obs2.getVersionOrigen()).toBe(1);
    expect(obs2.getVersionSolventada()).toBeNull();

    expect(obs3.getNumeroSecuencia()).toBe(3);
    expect(obs3.getEstadoSolvencia()).toBe(EstadosSolvencia.SOLVENTADA);
    expect(obs3.getVersionOrigen()).toBe(2);
    expect(obs3.getVersionSolventada()).toBe(3);

    expect(obs4.getNumeroSecuencia()).toBe(4);
    expect(obs4.getEstadoSolvencia()).toBe(EstadosSolvencia.NO_SOLVENTADA);
    expect(obs4.getVersionOrigen()).toBe(3);
    expect(obs4.getVersionSolventada()).toBeNull();

    // Las entidades previas de V2 no deben haber sido mutadas
    expect(obsPrevia2.getEstadoSolvencia()).toBe(
      EstadosSolvencia.NO_SOLVENTADA,
    );
    expect(obsPrevia3.getVersionSolventada()).toBeNull();
  });

  it('2. debe reabrir por regresión una observación solventada en V2 dejando versionSolventada = null en V3 sin mutar V2', () => {
    const subactividad = crearSubactividadEnRevision({
      ultimaVersionEntrega: 3,
    });

    const obsV2 = crearObservacionPrevia({
      id: 'obs-v2-1',
      entregaId: ID_ENTREGA_V2,
      numeroSecuencia: 1,
      descripcion: 'Portada institucional aprobada en V2.',
      estadoSolvencia: EstadosSolvencia.SOLVENTADA,
      versionOrigen: 1,
      versionSolventada: 2,
    });
    const entregaV2 = crearEntrega({
      id: ID_ENTREGA_V2,
      version: 2,
      estadoDictamen: EstadosDictamen.DEVUELTA_CON_OBSERVACIONES,
      observaciones: [obsV2],
    });
    const entregaV3 = crearEntrega({ id: ID_ENTREGA_V3, version: 3 });

    const resultado = subactividad.dictaminarDevolucion(actorJefa1, ID_JEFA_1, {
      entregaIdSolicitada: ID_ENTREGA_V3,
      entregaActual: entregaV3,
      observacionesPrevias: [obsV2],
      observacionesArrastradas: [
        {
          numeroSecuencia: 1,
          descripcion:
            'Se reabre por regresión: el documento reenviado omitió la firma.',
          estadoSolvencia: EstadosSolvencia.NO_SOLVENTADA,
        },
      ],
      nuevasObservaciones: [],
      fechaDictamen: FECHA_DICTAMEN,
      generadorId: crearGeneradorIdDeterminista('obs-reapertura'),
    });

    const [obsReabiertaV3] = resultado.observacionesSnapshot;
    expect(obsReabiertaV3.getId()).not.toBe(obsV2.getId());
    expect(obsReabiertaV3.getEntregaId()).toBe(ID_ENTREGA_V3);
    expect(obsReabiertaV3.getNumeroSecuencia()).toBe(1);
    expect(obsReabiertaV3.getEstadoSolvencia()).toBe(
      EstadosSolvencia.NO_SOLVENTADA,
    );
    expect(obsReabiertaV3.getVersionOrigen()).toBe(1);
    expect(obsReabiertaV3.getVersionSolventada()).toBeNull();

    // Snapshot histórico de V2 permanece inmutable
    const [obsHistoricaV2] = entregaV2.getObservaciones();
    expect(obsHistoricaV2.getEntregaId()).toBe(ID_ENTREGA_V2);
    expect(obsHistoricaV2.getEstadoSolvencia()).toBe(
      EstadosSolvencia.SOLVENTADA,
    );
    expect(obsHistoricaV2.getVersionSolventada()).toBe(2);
    expect(obsHistoricaV2.getDescripcion()).toBe(
      'Portada institucional aprobada en V2.',
    );
  });

  it('3. debe rechazar devolución sin hallazgos abiertos con DATOS_INSUFICIENTES', () => {
    const subactividad = crearSubactividadEnRevision({
      ultimaVersionEntrega: 3,
    });
    const entregaV3 = crearEntrega({ id: ID_ENTREGA_V3, version: 3 });

    const obsPrevia1 = crearObservacionPrevia({
      id: 'obs-v2-1',
      numeroSecuencia: 1,
      descripcion: 'Observación previa 1 pendiente de validar.',
      estadoSolvencia: EstadosSolvencia.NO_SOLVENTADA,
      versionOrigen: 1,
      versionSolventada: null,
    });

    const error = capturarReglaNegocioException(() =>
      subactividad.dictaminarDevolucion(actorJefa1, ID_JEFA_1, {
        entregaIdSolicitada: ID_ENTREGA_V3,
        entregaActual: entregaV3,
        observacionesPrevias: [obsPrevia1],
        observacionesArrastradas: [
          {
            numeroSecuencia: 1,
            descripcion: 'Observación previa 1 solventada completamente.',
            estadoSolvencia: EstadosSolvencia.SOLVENTADA,
          },
        ],
        nuevasObservaciones: [],
      }),
    );

    expect(error.codigoViolado).toBe(CodigoDeViolacion.DATOS_INSUFICIENTES);
    expect(subactividad.getEstado()).toBe(EstadosActividades.EN_REVISION);
    expect(entregaV3.getEstadoDictamen()).toBe(EstadosDictamen.EN_REVISION);
  });

  it('4. debe rechazar con DATOS_INSUFICIENTES cuando se omite una observación arrastrada', () => {
    const subactividad = crearSubactividadEnRevision({
      ultimaVersionEntrega: 3,
    });
    const entregaV3 = crearEntrega({ id: ID_ENTREGA_V3, version: 3 });

    const obsPrevia1 = crearObservacionPrevia({
      id: 'obs-v2-1',
      numeroSecuencia: 1,
      descripcion: 'Observación #1 de versión 2.',
      estadoSolvencia: EstadosSolvencia.NO_SOLVENTADA,
      versionOrigen: 1,
      versionSolventada: null,
    });
    const obsPrevia2 = crearObservacionPrevia({
      id: 'obs-v2-2',
      numeroSecuencia: 2,
      descripcion: 'Observación #2 de versión 2.',
      estadoSolvencia: EstadosSolvencia.PARCIALMENTE_SOLVENTADA,
      versionOrigen: 2,
      versionSolventada: null,
    });

    const error = capturarReglaNegocioException(() =>
      subactividad.dictaminarDevolucion(actorJefa1, ID_JEFA_1, {
        entregaIdSolicitada: ID_ENTREGA_V3,
        entregaActual: entregaV3,
        observacionesPrevias: [obsPrevia1, obsPrevia2],
        observacionesArrastradas: [
          {
            numeroSecuencia: 1,
            descripcion: 'Observación #1 sigue pendiente.',
            estadoSolvencia: EstadosSolvencia.NO_SOLVENTADA,
          },
        ],
        nuevasObservaciones: [],
      }),
    );

    expect(error.codigoViolado).toBe(CodigoDeViolacion.DATOS_INSUFICIENTES);
    expect(error.message).toContain('#2');
    expect(subactividad.getEstado()).toBe(EstadosActividades.EN_REVISION);
    expect(entregaV3.getEstadoDictamen()).toBe(EstadosDictamen.EN_REVISION);
  });

  it('5. debe autorizar limpiamente cuando todas las observaciones quedan SOLVENTADA', () => {
    const subactividad = crearSubactividadEnRevision({
      ultimaVersionEntrega: 2,
    });
    const entregaV2 = crearEntrega({ id: ID_ENTREGA_V2, version: 2 });

    const obsPrevia1 = crearObservacionPrevia({
      id: 'obs-v1-1',
      entregaId: ID_ENTREGA_V1,
      numeroSecuencia: 1,
      descripcion: 'Portada institucional corregida en V1.',
      estadoSolvencia: EstadosSolvencia.SOLVENTADA,
      versionOrigen: 1,
      versionSolventada: 1,
    });
    const obsPrevia2 = crearObservacionPrevia({
      id: 'obs-v1-2',
      entregaId: ID_ENTREGA_V1,
      numeroSecuencia: 2,
      descripcion: 'Firmas autógrafas faltantes.',
      estadoSolvencia: EstadosSolvencia.NO_SOLVENTADA,
      versionOrigen: 1,
      versionSolventada: null,
    });

    const resultado = subactividad.dictaminarAprobacion(actorJefa1, ID_JEFA_1, {
      entregaIdSolicitada: ID_ENTREGA_V2,
      entregaActual: entregaV2,
      observacionesPrevias: [obsPrevia1, obsPrevia2],
      observacionesArrastradas: [
        {
          numeroSecuencia: 1,
          descripcion: 'Portada institucional corregida en V1.',
          estadoSolvencia: EstadosSolvencia.SOLVENTADA,
        },
        {
          numeroSecuencia: 2,
          descripcion: 'Firmas autógrafas validadas en V2.',
          estadoSolvencia: EstadosSolvencia.SOLVENTADA,
        },
      ],
      nuevasObservaciones: [],
      forzarAutorizacionConPendientes: false,
      comentarioDictamen: 'Subactividad aprobada sin pendientes.',
      fechaDictamen: FECHA_DICTAMEN,
      generadorId: crearGeneradorIdDeterminista('obs-aprob'),
    });

    expect(resultado.estadoAnterior).toBe(EstadosActividades.EN_REVISION);
    expect(resultado.estadoNuevo).toBe(EstadosActividades.CONCLUIDA);
    expect(subactividad.getEstado()).toBe(EstadosActividades.CONCLUIDA);
    expect(resultado.autorizadaConPendientes).toBe(false);

    expect(entregaV2.getEstadoDictamen()).toBe(EstadosDictamen.APROBADA);
    expect(entregaV2.getAutorizadaConPendientes()).toBe(false);
    expect(entregaV2.getDictaminadoPorUsuarioId()).toBe(ID_JEFA_1);
    expect(entregaV2.getFechaDictamen()).toEqual(FECHA_DICTAMEN);

    expect(resultado.resumenObservaciones).toEqual({
      total: 2,
      solventadas: 2,
      parcialmenteSolventadas: 0,
      noSolventadas: 0,
    });
    expect(resultado.observacionesSnapshot[0].getVersionSolventada()).toBe(1);
    expect(resultado.observacionesSnapshot[1].getVersionSolventada()).toBe(2);
  });

  it('6. debe bloquear con CONFIRMACION_SALVEDADES_REQUERIDA (409) al autorizar con 1 pendiente sin forzar', () => {
    const subactividad = crearSubactividadEnRevision({
      ultimaVersionEntrega: 3,
    });
    const entregaV3 = crearEntrega({ id: ID_ENTREGA_V3, version: 3 });

    const obsPrevia1 = crearObservacionPrevia({
      id: 'obs-v2-1',
      numeroSecuencia: 1,
      descripcion: 'Portada aprobada en V2.',
      estadoSolvencia: EstadosSolvencia.SOLVENTADA,
      versionOrigen: 1,
      versionSolventada: 2,
    });
    const obsPrevia2 = crearObservacionPrevia({
      id: 'obs-v2-2',
      numeroSecuencia: 2,
      descripcion: 'Sello físico pendiente de coordinación.',
      estadoSolvencia: EstadosSolvencia.PARCIALMENTE_SOLVENTADA,
      versionOrigen: 1,
      versionSolventada: null,
    });

    const error = capturarReglaNegocioException(() =>
      subactividad.dictaminarAprobacion(actorJefa1, ID_JEFA_1, {
        entregaIdSolicitada: ID_ENTREGA_V3,
        entregaActual: entregaV3,
        observacionesPrevias: [obsPrevia1, obsPrevia2],
        observacionesArrastradas: [
          {
            numeroSecuencia: 1,
            descripcion: 'Portada aprobada en V2.',
            estadoSolvencia: EstadosSolvencia.SOLVENTADA,
          },
          {
            numeroSecuencia: 2,
            descripcion: 'Sello físico pendiente de coordinación.',
            estadoSolvencia: EstadosSolvencia.PARCIALMENTE_SOLVENTADA,
          },
        ],
        nuevasObservaciones: [],
        forzarAutorizacionConPendientes: false,
      }),
    );

    expect(error.codigoViolado).toBe(
      CodigoDeViolacion.CONFIRMACION_SALVEDADES_REQUERIDA,
    );
    expect(error.detalles).toEqual({
      pendientes_totales: 1,
      no_solventadas: 0,
      parcialmente_solventadas: 1,
    });
    expect(subactividad.getEstado()).toBe(EstadosActividades.EN_REVISION);
    expect(entregaV3.getEstadoDictamen()).toBe(EstadosDictamen.EN_REVISION);
  });

  it('7. debe rechazar salvedades con comentario < 15 chars y concluir con autorizadaConPendientes = true si >= 15 chars', () => {
    const obsPrevia = crearObservacionPrevia({
      id: 'obs-v2-1',
      numeroSecuencia: 1,
      descripcion: 'Pendiente firma complementaria.',
      estadoSolvencia: EstadosSolvencia.PARCIALMENTE_SOLVENTADA,
      versionOrigen: 1,
      versionSolventada: null,
    });

    // Subcaso A: justificación corta (5 caracteres) -> DATOS_INSUFICIENTES
    const subactividadCorta = crearSubactividadEnRevision({
      ultimaVersionEntrega: 3,
    });
    const entregaCorta = crearEntrega({ id: ID_ENTREGA_V3, version: 3 });

    const errorJustificacionCorta = capturarReglaNegocioException(() =>
      subactividadCorta.dictaminarAprobacion(actorJefa1, ID_JEFA_1, {
        entregaIdSolicitada: ID_ENTREGA_V3,
        entregaActual: entregaCorta,
        observacionesPrevias: [obsPrevia],
        observacionesArrastradas: [
          {
            numeroSecuencia: 1,
            descripcion: 'Pendiente firma complementaria.',
            estadoSolvencia: EstadosSolvencia.PARCIALMENTE_SOLVENTADA,
          },
        ],
        nuevasObservaciones: [],
        forzarAutorizacionConPendientes: true,
        comentarioDictamen: 'Corto',
      }),
    );

    expect(errorJustificacionCorta.codigoViolado).toBe(
      CodigoDeViolacion.DATOS_INSUFICIENTES,
    );
    expect(subactividadCorta.getEstado()).toBe(EstadosActividades.EN_REVISION);
    expect(entregaCorta.getEstadoDictamen()).toBe(EstadosDictamen.EN_REVISION);

    // Subcaso B: justificación válida (30 caracteres) -> CONCLUIDA con salvedades
    const subactividadValida = crearSubactividadEnRevision({
      ultimaVersionEntrega: 3,
    });
    const entregaValida = crearEntrega({ id: ID_ENTREGA_V3, version: 3 });
    const justificacionValida = 'Justificacion valida de cierre';

    const resultado = subactividadValida.dictaminarAprobacion(
      actorJefa1,
      ID_JEFA_1,
      {
        entregaIdSolicitada: ID_ENTREGA_V3,
        entregaActual: entregaValida,
        observacionesPrevias: [obsPrevia],
        observacionesArrastradas: [
          {
            numeroSecuencia: 1,
            descripcion: 'Pendiente firma complementaria.',
            estadoSolvencia: EstadosSolvencia.PARCIALMENTE_SOLVENTADA,
          },
        ],
        nuevasObservaciones: [],
        forzarAutorizacionConPendientes: true,
        comentarioDictamen: justificacionValida,
        fechaDictamen: FECHA_DICTAMEN,
        generadorId: crearGeneradorIdDeterminista('obs-salv'),
      },
    );

    expect(resultado.estadoNuevo).toBe(EstadosActividades.CONCLUIDA);
    expect(subactividadValida.getEstado()).toBe(EstadosActividades.CONCLUIDA);
    expect(resultado.autorizadaConPendientes).toBe(true);
    expect(entregaValida.getEstadoDictamen()).toBe(EstadosDictamen.APROBADA);
    expect(entregaValida.getAutorizadaConPendientes()).toBe(true);
    expect(entregaValida.getComentarioDictamen()).toBe(justificacionValida);
    expect(entregaValida.getDictaminadoPorUsuarioId()).toBe(ID_JEFA_1);
    expect(
      resultado.observacionesSnapshot[0].getVersionSolventada(),
    ).toBeNull();
  });

  it('8. debe lanzar CONFLICTO_CONCURRENCIA (409) por entrega distinta/ya dictaminada y ACCESO_DENEGADO (403) para otra Jefa', () => {
    const subactividad = crearSubactividadEnRevision({
      ultimaVersionEntrega: 3,
    });
    const entregaV3 = crearEntrega({ id: ID_ENTREGA_V3, version: 3 });

    // Concurrencia: entrega_id solicitado distinto al activo en revisión
    const errorEntregaDistinta = capturarReglaNegocioException(() =>
      subactividad.dictaminarDevolucion(actorJefa1, ID_JEFA_1, {
        entregaIdSolicitada: ID_ENTREGA_V2,
        entregaActual: entregaV3,
        observacionesPrevias: [],
        observacionesArrastradas: [],
        nuevasObservaciones: [
          {
            descripcion: 'Nueva observación de prueba.',
            estadoSolvencia: EstadosSolvencia.NO_SOLVENTADA,
          },
        ],
      }),
    );

    expect(errorEntregaDistinta.codigoViolado).toBe(
      CodigoDeViolacion.CONFLICTO_CONCURRENCIA,
    );

    // Concurrencia: entrega ya dictaminada previamente
    const entregaYaDictaminada = crearEntrega({
      id: ID_ENTREGA_V3,
      version: 3,
      estadoDictamen: EstadosDictamen.APROBADA,
    });

    const errorDobleDictamen = capturarReglaNegocioException(() =>
      subactividad.dictaminarAprobacion(actorJefa1, ID_JEFA_1, {
        entregaIdSolicitada: ID_ENTREGA_V3,
        entregaActual: entregaYaDictaminada,
        observacionesPrevias: [],
        observacionesArrastradas: [],
        nuevasObservaciones: [],
      }),
    );

    expect(errorDobleDictamen.codigoViolado).toBe(
      CodigoDeViolacion.CONFLICTO_CONCURRENCIA,
    );

    // Aislamiento Multi-Jefa (IDOR): JEFA_2 intenta dictaminar subactividad de JEFA_1
    const errorOtraJefaDevolucion = capturarReglaNegocioException(() =>
      subactividad.dictaminarDevolucion(actorJefa2, ID_JEFA_2, {
        entregaIdSolicitada: ID_ENTREGA_V3,
        entregaActual: entregaV3,
        observacionesPrevias: [],
        observacionesArrastradas: [],
        nuevasObservaciones: [
          {
            descripcion: 'Intento no autorizado desde otra jefatura.',
            estadoSolvencia: EstadosSolvencia.NO_SOLVENTADA,
          },
        ],
      }),
    );

    expect(errorOtraJefaDevolucion.codigoViolado).toBe(
      CodigoDeViolacion.ACCESO_DENEGADO,
    );

    const errorOtraJefaAprobacion = capturarReglaNegocioException(() =>
      subactividad.dictaminarAprobacion(actorJefa2, ID_JEFA_2, {
        entregaIdSolicitada: ID_ENTREGA_V3,
        entregaActual: entregaV3,
        observacionesPrevias: [],
        observacionesArrastradas: [],
        nuevasObservaciones: [],
      }),
    );

    expect(errorOtraJefaAprobacion.codigoViolado).toBe(
      CodigoDeViolacion.ACCESO_DENEGADO,
    );
    expect(subactividad.getEstado()).toBe(EstadosActividades.EN_REVISION);
    expect(entregaV3.getEstadoDictamen()).toBe(EstadosDictamen.EN_REVISION);
  });

  it('valida tenencia por centroId (rotación), auditor por usuario_id y trazabilidad enviadoPorUsuarioId', () => {
    const actorContralor = crearActor(Roles.CONTRALOR);
    const actorAuditor = crearActor(Roles.AUDITOR);

    const subactividad = crearSubactividadEnRevision({
      auditoresUsuariosIds: [ID_AUDITOR_USUARIO],
    });
    // Contralor vigente en el centro sí accede
    expect(() =>
      subactividad.validarAccesoLecturaEvidencia(
        actorContralor,
        ID_CONTRALOR,
        ID_CENTRO_CUCEI,
      ),
    ).not.toThrow();

    // Contralor rotado a otro centro (o sin centro) es rechazado
    expect(
      capturarReglaNegocioException(() =>
        subactividad.validarAccesoLecturaEvidencia(
          actorContralor,
          ID_CONTRALOR,
          ID_CENTRO_CUCS,
        ),
      ).codigoViolado,
    ).toBe(CodigoDeViolacion.ACCESO_DENEGADO);

    // Auditor asignado por usuario_id en mismo centro sí accede
    expect(() =>
      subactividad.validarAccesoLecturaEvidencia(
        actorAuditor,
        ID_AUDITOR_USUARIO,
        ID_CENTRO_CUCEI,
      ),
    ).not.toThrow();

    // Auditor en otro centro es rechazado aunque esté en la lista
    expect(
      capturarReglaNegocioException(() =>
        subactividad.validarAccesoLecturaEvidencia(
          actorAuditor,
          ID_AUDITOR_USUARIO,
          ID_CENTRO_CUCS,
        ),
      ).codigoViolado,
    ).toBe(CodigoDeViolacion.ACCESO_DENEGADO);

    // consolidarEntregaARevision asigna enviadoPorUsuarioId = idUsuarioActual
    const subDevuelta = new SubactividadEntity(
      ID_SUBACTIVIDAD,
      '05.1',
      'Tarea con evidencia',
      EstadosActividades.DEVUELTA,
      TipoSubActividad.AUDITORIA,
      FECHA_INICIO,
      FECHA_TERMINO,
      FECHA_ENVIO,
      null,
      null,
      2026,
    );
    subDevuelta.inyectarContextoEjecucion({
      poaEstado: EstadosPoa.AUTORIZADA,
      centroId: ID_CENTRO_CUCEI,
      idUsuarioJefa: ID_JEFA_1,
      auditoresUsuariosIds: [],
      centroClave: 'CUCEI',
      anioFiscal: 2026,
      ultimaVersionEntrega: 1,
    });
    const evidencia = subDevuelta.registrarIntencionCargaEvidencia(
      actorContralor,
      ID_CONTRALOR,
      {
        archivoId: 'ev-1',
        nombreOriginal: 'soporte.pdf',
        mimeType: 'application/pdf',
        pesoBytes: 1024,
      },
      ID_CENTRO_CUCEI,
    );
    evidencia.confirmarCarga(1024);

    const { entrega } = subDevuelta.consolidarEntregaARevision(
      actorContralor,
      ID_CONTRALOR,
      {
        entregaId: 'entrega-v2-uuid',
        comentariosEntrega: 'Reenvío actualizado',
        evidenciasEnBorrador: [evidencia],
        fechaEnvio: FECHA_ENVIO,
      },
      ID_CENTRO_CUCEI,
    );
    expect(entrega.getEnviadoPorUsuarioId()).toBe(ID_CONTRALOR);
  });
});
