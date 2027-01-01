import 'dotenv/config';
import {
  PrismaClient,
  RolUsuario,
  TipoActividad,
  EstadoPoa,
  EstadoSubActividad,
  EstadoDictamen,
  EstadoInvitacion,
  EstadoSolvencia,
  EstadoArchivoEvidencia,
  EstadoUsuario,
} from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaPg } from '@prisma/adapter-pg';
import { createHash, randomUUID } from 'crypto';

// ==========================================
// CONEXIÓN A BASE DE DATOS (PRISMA 7 + PG)
// ==========================================
const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DATABASE_URL,
  }),
});

// ==========================================
// CONSTANTES E IDENTIFICADORES DETERMINISTAS (UUID v4)
// ==========================================
export const SEED_IDS = {
  usuarios: {
    contralorGeneral: '00000000-0000-4000-8000-000000000001',
    jefa1: '11111111-1111-4111-8111-111111111111',
    jefa2: '11111111-1111-4111-8111-111111111112',
    contralorCucei: 'a8f99f0d-c949-4feb-b849-44a5305e2f45',
    contralorCuvalles: 'b8f99f0d-c949-4feb-b849-44a5305e2f46',
    contralorCucs: 'c8f99f0d-c949-4feb-b849-44a5305e2f47',
    contralorCucea: 'd8f99f0d-c949-4feb-b849-44a5305e2f48',
    contralorCucsh: 'e8f99f0d-c949-4feb-b849-44a5305e2f49',
    contralorCutonala: 'f8f99f0d-c949-4feb-b849-44a5305e2f50',
    contralorSinCentro: '99999999-9999-4999-8999-999999999901',
    auditorCucei1: '22222222-2222-4222-8222-222222222222',
    auditorCucei2: '33333333-3333-4333-8333-333333333333',
    auditorCuvalles: '44444444-4444-4444-8444-444444444444',
    auditorCucs: '55555555-5555-4555-8555-555555555555',
    auditorCucea1: '66666666-6666-4666-8666-666666666661',
    auditorCucea2: '66666666-6666-4666-8666-666666666662',
    auditorCucsh: '77777777-7777-4777-8777-777777777771',
    auditorCutonala: '88888888-8888-4888-8888-888888888881',
  },
  centros: {
    cucei: 'c1111111-1111-4111-8111-111111111101',
    cuvalles: 'c1111111-1111-4111-8111-111111111102',
    cucs: 'c1111111-1111-4111-8111-111111111103',
    cucea: 'c2222222-2222-4222-8222-222222222201',
    cucsh: 'c2222222-2222-4222-8222-222222222202',
    cutonala: 'c2222222-2222-4222-8222-222222222203',
  },
  actividades: {
    cuceiAct05: 'a1b2c3d4-1111-4222-8333-444455556666',
  },
  subactividades: {
    casoAAuditoriaV1EnRevision: '4a000001-0001-4000-8000-000000000001',
    casoBAuditoriaV3EnRevision: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
    casoCRevisionV1EnRevision: '4a000003-0003-4000-8000-000000000003',
    casoDConcluidaSalvedades: '4a000004-0004-4000-8000-000000000004',
    cuceiRezagoEnRevisionV2: '4a000005-0005-4000-8000-000000000005',
    jefa2CuceaEnRevisionV2: '4b000001-0001-4000-8000-000000000001',
    jefa2CuceaConcluidaSalvedades: '4b000002-0002-4000-8000-000000000002',
  },
  entregas: {
    casoAV1: 'e1000001-0001-4000-8000-000000000001',
    casoBV1: 'e1111111-aaaa-4bbb-8ccc-dddddddddddd',
    casoBV2: 'e2222222-aaaa-4bbb-8ccc-dddddddddddd',
    casoBV3: 'e3333333-aaaa-4bbb-8ccc-dddddddddddd',
    casoCV1: 'e1000000-aaaa-4bbb-8ccc-dddddddddddd',
    casoDV1: 'e4000004-0001-4000-8000-000000000001',
    casoDV2: 'e4000004-0002-4000-8000-000000000002',
    cuceiRezagoV1: 'e5000005-0001-4000-8000-000000000001',
    cuceiRezagoV2: 'e5000005-0002-4000-8000-000000000002',
    jefa2CuceaV1: 'e2000001-0001-4000-8000-000000000001',
    jefa2CuceaV2: 'e2000001-0002-4000-8000-000000000002',
    jefa2SalvedadesV1: 'e2000002-0001-4000-8000-000000000001',
    jefa2SalvedadesV2: 'e2000002-0002-4000-8000-000000000002',
  },
  evidencias: {
    casoBV3Pdf: 'f1111111-aaaa-4bbb-8ccc-111111111111',
    casoBV3Xlsx: 'f2222222-aaaa-4bbb-8ccc-222222222222',
    casoCV1Pdf: 'f3333333-aaaa-4bbb-8ccc-333333333333',
  },
} as const;

const MIME = {
  PDF: 'application/pdf',
  XLSX: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  DOCX: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  PPTX: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  ZIP: 'application/zip',
} as const;

// ==========================================
// UTILIDADES DE FECHAS Y DOMINIO
// ==========================================
const addDays = (date: Date, days: number): Date => {
  const result = new Date(date.getTime());
  result.setDate(result.getDate() + days);
  return result;
};

const subDays = (date: Date, days: number): Date => {
  const result = new Date(date.getTime());
  result.setDate(result.getDate() - days);
  return result;
};

const clampFechaEnAnioFiscal = (fecha: Date, anioFiscal: number): Date => {
  const inicioAnio = new Date(Date.UTC(anioFiscal, 0, 2, 12, 0, 0));
  const finAnio = new Date(Date.UTC(anioFiscal, 11, 30, 12, 0, 0));
  if (fecha.getTime() < inicioAnio.getTime()) return inicioAnio;
  if (fecha.getTime() > finAnio.getTime()) return finAnio;
  return fecha;
};

const fechaAnioAnterior = (
  anioAnterior: number,
  mesBase0: number,
  dia: number,
): Date => new Date(Date.UTC(anioAnterior, mesBase0, dia, 12, 0, 0));

const diffWeeks = (d1: Date, d2: Date): number =>
  Math.max(
    1,
    Math.ceil(
      Math.abs(d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24 * 7),
    ),
  );

const calcularIndiceOrden = (orden: string): number => {
  const partes = orden.split('.');
  const mayor = parseInt(partes[0] || '0', 10);
  const menor = parseInt(partes[1] || '0', 10);
  return (isNaN(mayor) ? 0 : mayor * 1000) + (isNaN(menor) ? 0 : menor);
};

const construirS3Key = (
  centroClave: string,
  anioFiscal: number,
  subActividadId: string,
  versionDestino: number,
  archivoId: string,
  nombreOriginal: string,
): string => {
  const centro = centroClave.trim().toLowerCase();
  const prefijoVersion = `v${String(versionDestino).padStart(2, '0')}`;
  return `${centro}/${anioFiscal}/subactividades/${subActividadId}/${prefijoVersion}/${archivoId}-${nombreOriginal}`;
};

// ==========================================
// TIPOS Y BUILDERS CON VALIDACIÓN DE COHERENCIA
// ==========================================
interface ObservacionSeedInput {
  numero_secuencia: number;
  descripcion: string;
  estado_solvencia: 'NO_SOLVENTADA' | 'PARCIALMENTE_SOLVENTADA' | 'SOLVENTADA';
  version_origen: number;
  version_solventada: number | null;
}

interface EvidenciaSeedInput {
  id?: string;
  nombre_original: string;
  peso_bytes: number;
  tipo_mime: string;
  fecha_creacion?: Date;
}

interface EntregaSeedInput {
  id?: string;
  version: number;
  estado_dictamen: EstadoDictamen;
  comentarios_entrega: string;
  comentario_dictamen: string | null;
  autorizada_con_pendientes?: boolean;
  fecha_envio: Date;
  fecha_dictamen: Date | null;
  evidencias: EvidenciaSeedInput[];
  observaciones: ObservacionSeedInput[];
}

interface EvidenciaBorradorSeedInput {
  nombre_original: string;
  peso_bytes: number;
  tipo_mime: string;
  estado: 'PENDIENTE' | 'BORRADOR';
  fecha_creacion: Date;
}

interface SubActividadSeedInput {
  id?: string;
  numero_orden: string;
  descripcion_tarea: string;
  estado_operativo: EstadoSubActividad;
  tipo: TipoActividad;
  fecha_inicio: Date;
  fecha_termino: Date;
  banco_sub_actividad_id?: string | null;
  entregas?: EntregaSeedInput[];
  evidencias_buzon?: EvidenciaBorradorSeedInput[];
}

interface ActividadSeedInput {
  id?: string;
  folio: string;
  titulo: string;
  justificacion: string;
  objetivo_general: string;
  objetivos_part: string;
  meta_proyecto: string;
  indicadores: string;
  es_rezago: boolean;
  banco_actividad_id?: string | null;
  auditores_ids: string[];
  sub_actividades: SubActividadSeedInput[];
}

interface PoaContextoSeed {
  poaId: string;
  poaEstado: EstadoPoa;
  anioFiscal: number;
  centroClave: string;
  jefaUsuarioId: string;
  enviadoPorUsuarioId?: string | null;
}

const validarObservacionesCoherentes = (
  entrega: EntregaSeedInput,
  observaciones: ObservacionSeedInput[],
): void => {
  const ordenadas = [...observaciones].sort(
    (a, b) => a.numero_secuencia - b.numero_secuencia,
  );

  for (let i = 0; i < ordenadas.length; i++) {
    const obs = ordenadas[i];
    if (obs.numero_secuencia !== i + 1) {
      throw new Error(
        `Secuencia inválida en entrega v${entrega.version}: esperado #${i + 1}, recibido #${obs.numero_secuencia}`,
      );
    }
    if (obs.version_origen < 1 || obs.version_origen > entrega.version) {
      throw new Error(
        `version_origen inválida (${obs.version_origen}) en entrega v${entrega.version}`,
      );
    }
    if (obs.estado_solvencia === 'SOLVENTADA') {
      if (
        obs.version_solventada === null ||
        obs.version_solventada < obs.version_origen ||
        obs.version_solventada > entrega.version
      ) {
        throw new Error(
          `Observación #${obs.numero_secuencia} SOLVENTADA requiere version_solventada válida en entrega v${entrega.version}`,
        );
      }
    } else if (obs.version_solventada !== null) {
      throw new Error(
        `Observación #${obs.numero_secuencia} abierta no puede tener version_solventada`,
      );
    }
  }
};

const validarCoherenciaSubactividad = (
  ctx: PoaContextoSeed,
  sub: SubActividadSeedInput,
): void => {
  const entregas = [...(sub.entregas ?? [])].sort(
    (a, b) => a.version - b.version,
  );

  if (ctx.poaEstado !== EstadoPoa.AUTORIZADO) {
    if (
      sub.estado_operativo !== EstadoSubActividad.SIN_EMPEZAR ||
      entregas.length > 0
    ) {
      throw new Error(
        `Subactividad ${sub.numero_orden} en POA ${ctx.poaEstado} debe estar SIN_EMPEZAR y sin entregas`,
      );
    }
    return;
  }

  const requiereEntregas =
    sub.estado_operativo === EstadoSubActividad.EN_REVISION ||
    sub.estado_operativo === EstadoSubActividad.DEVUELTA ||
    sub.estado_operativo === EstadoSubActividad.CONCLUIDA;

  if (!requiereEntregas && entregas.length > 0) {
    throw new Error(
      `Subactividad ${sub.numero_orden} en estado ${sub.estado_operativo} no debe tener entregas`,
    );
  }

  if (requiereEntregas && entregas.length === 0) {
    throw new Error(
      `Subactividad ${sub.numero_orden} en estado ${sub.estado_operativo} requiere al menos 1 entrega`,
    );
  }

  if (entregas.length === 0) return;

  for (let i = 0; i < entregas.length; i++) {
    const ent = entregas[i];
    if (ent.version !== i + 1) {
      throw new Error(
        `Versión discontinua en ${sub.numero_orden}: esperado ${i + 1}, recibido ${ent.version}`,
      );
    }
    if (ent.evidencias.length === 0) {
      throw new Error(
        `Entrega v${ent.version} de ${sub.numero_orden} debe tener >= 1 evidencia ENVIADO`,
      );
    }

    const esUltima = i === entregas.length - 1;
    if (
      !esUltima &&
      ent.estado_dictamen !== EstadoDictamen.DEVUELTA_CON_OBSERVACIONES
    ) {
      throw new Error(
        `Entrega histórica v${ent.version} de ${sub.numero_orden} debe estar DEVUELTA_CON_OBSERVACIONES`,
      );
    }

    if (ent.estado_dictamen === EstadoDictamen.EN_REVISION) {
      if (ent.fecha_dictamen !== null || ent.observaciones.length > 0) {
        throw new Error(
          `Entrega EN_REVISION v${ent.version} de ${sub.numero_orden} no debe tener dictamen ni observaciones`,
        );
      }
    } else if (
      ent.estado_dictamen === EstadoDictamen.DEVUELTA_CON_OBSERVACIONES
    ) {
      if (!ent.fecha_dictamen || !ent.comentario_dictamen?.trim()) {
        throw new Error(
          `Entrega devuelta v${ent.version} de ${sub.numero_orden} requiere fecha_dictamen y comentario_dictamen`,
        );
      }
      validarObservacionesCoherentes(ent, ent.observaciones);
      const abiertas = ent.observaciones.filter(
        (o) => o.estado_solvencia !== 'SOLVENTADA',
      ).length;
      if (abiertas === 0) {
        throw new Error(
          `Entrega devuelta v${ent.version} de ${sub.numero_orden} debe tener >= 1 observación abierta`,
        );
      }
    } else if (ent.estado_dictamen === EstadoDictamen.APROBADA) {
      if (!ent.fecha_dictamen) {
        throw new Error(
          `Entrega aprobada v${ent.version} de ${sub.numero_orden} requiere fecha_dictamen`,
        );
      }
      validarObservacionesCoherentes(ent, ent.observaciones);
      const abiertas = ent.observaciones.filter(
        (o) => o.estado_solvencia !== 'SOLVENTADA',
      ).length;
      const conSalvedades = ent.autorizada_con_pendientes === true;
      if (conSalvedades) {
        if (
          abiertas === 0 ||
          (ent.comentario_dictamen?.trim().length ?? 0) < 15
        ) {
          throw new Error(
            `Entrega aprobada con salvedades de ${sub.numero_orden} requiere >= 1 abierta y comentario >= 15 chars`,
          );
        }
      } else if (abiertas > 0) {
        throw new Error(
          `Entrega aprobada limpia de ${sub.numero_orden} no puede tener observaciones abiertas`,
        );
      }
    }
  }

  const ultima = entregas[entregas.length - 1];
  const mapaEsperado: Record<EstadoDictamen, EstadoSubActividad> = {
    [EstadoDictamen.EN_REVISION]: EstadoSubActividad.EN_REVISION,
    [EstadoDictamen.DEVUELTA_CON_OBSERVACIONES]: EstadoSubActividad.DEVUELTA,
    [EstadoDictamen.APROBADA]: EstadoSubActividad.CONCLUIDA,
  };

  if (mapaEsperado[ultima.estado_dictamen] !== sub.estado_operativo) {
    throw new Error(
      `Estado operativo ${sub.estado_operativo} de ${sub.numero_orden} no coincide con última entrega ${ultima.estado_dictamen}`,
    );
  }
};

const crearSubactividadConCadena = async (
  ctx: PoaContextoSeed,
  actividadId: string,
  subInput: SubActividadSeedInput,
): Promise<{
  fecha_inicio: Date;
  fecha_termino: Date;
  estado_operativo: EstadoSubActividad;
}> => {
  validarCoherenciaSubactividad(ctx, subInput);

  const subId = subInput.id ?? randomUUID();
  const entregasOrdenadas = [...(subInput.entregas ?? [])].sort(
    (a, b) => a.version - b.version,
  );
  const ultimaEntrega =
    entregasOrdenadas.length > 0
      ? entregasOrdenadas[entregasOrdenadas.length - 1]
      : null;

  await prisma.subActividad.create({
    data: {
      id: subId,
      actividad_id: actividadId,
      numero_orden: subInput.numero_orden,
      indice_orden: calcularIndiceOrden(subInput.numero_orden),
      descripcion_tarea: subInput.descripcion_tarea,
      estado_operativo: subInput.estado_operativo,
      tipo: subInput.tipo,
      fecha_inicio: subInput.fecha_inicio,
      fecha_termino: subInput.fecha_termino,
      fecha_envio: ultimaEntrega ? ultimaEntrega.fecha_envio : null,
      semanas_totales: diffWeeks(subInput.fecha_inicio, subInput.fecha_termino),
      banco_sub_actividad_id: subInput.banco_sub_actividad_id ?? null,
    },
  });

  for (const ent of entregasOrdenadas) {
    const entregaId = ent.id ?? randomUUID();
    const esDictaminada = ent.estado_dictamen !== EstadoDictamen.EN_REVISION;

    await prisma.entregaSubActividad.create({
      data: {
        id: entregaId,
        sub_actividad_id: subId,
        version: ent.version,
        estado_dictamen: ent.estado_dictamen,
        comentarios_entrega: ent.comentarios_entrega,
        comentario_dictamen: ent.comentario_dictamen,
        autorizada_con_pendientes: ent.autorizada_con_pendientes ?? false,
        dictaminado_por_usuario_id: esDictaminada ? ctx.jefaUsuarioId : null,
        enviado_por_usuario_id: ctx.enviadoPorUsuarioId ?? null,
        fecha_envio: ent.fecha_envio,
        fecha_dictamen: ent.fecha_dictamen,
      },
    });

    await prisma.evidencia.createMany({
      data: ent.evidencias.map((ev) => {
        const archivoId = ev.id ?? randomUUID();
        return {
          id: archivoId,
          sub_actividad_id: subId,
          entrega_id: entregaId,
          nombre_original: ev.nombre_original,
          s3_key: construirS3Key(
            ctx.centroClave,
            ctx.anioFiscal,
            subId,
            ent.version,
            archivoId,
            ev.nombre_original,
          ),
          peso_bytes: ev.peso_bytes,
          tipo_mime: ev.tipo_mime,
          estado: EstadoArchivoEvidencia.ENVIADO,
          fecha_creacion: ev.fecha_creacion ?? ent.fecha_envio,
        };
      }),
    });

    if (ent.observaciones.length > 0) {
      await prisma.observacion.createMany({
        data: ent.observaciones.map((obs) => ({
          entrega_id: entregaId,
          numero_secuencia: obs.numero_secuencia,
          descripcion: obs.descripcion,
          estado_solvencia: EstadoSolvencia[obs.estado_solvencia],
          version_origen: obs.version_origen,
          version_solventada: obs.version_solventada,
        })),
      });
    }
  }

  if (subInput.evidencias_buzon && subInput.evidencias_buzon.length > 0) {
    const siguienteVersion = entregasOrdenadas.length + 1;
    await prisma.evidencia.createMany({
      data: subInput.evidencias_buzon.map((ev) => {
        const archivoId = randomUUID();
        return {
          id: archivoId,
          sub_actividad_id: subId,
          entrega_id: null,
          nombre_original: ev.nombre_original,
          s3_key: construirS3Key(
            ctx.centroClave,
            ctx.anioFiscal,
            subId,
            siguienteVersion,
            archivoId,
            ev.nombre_original,
          ),
          peso_bytes: ev.peso_bytes,
          tipo_mime: ev.tipo_mime,
          estado: EstadoArchivoEvidencia[ev.estado],
          fecha_creacion: ev.fecha_creacion,
        };
      }),
    });
  }

  return {
    fecha_inicio: subInput.fecha_inicio,
    fecha_termino: subInput.fecha_termino,
    estado_operativo: subInput.estado_operativo,
  };
};

const crearActividadConSubactividades = async (
  ctx: PoaContextoSeed,
  input: ActividadSeedInput,
): Promise<void> => {
  if (input.sub_actividades.length === 0) {
    throw new Error(
      `Actividad ${input.folio} requiere al menos 1 subactividad`,
    );
  }

  const actividadId = input.id ?? randomUUID();

  await prisma.actividad.create({
    data: {
      id: actividadId,
      poa_id: ctx.poaId,
      folio: input.folio,
      titulo: input.titulo,
      justificacion: input.justificacion,
      objetivo_general: input.objetivo_general,
      objetivos_part: input.objetivos_part,
      meta_proyecto: input.meta_proyecto,
      indicadores: input.indicadores,
      es_rezago: input.es_rezago,
      banco_actividad_id: input.banco_actividad_id ?? null,
    },
  });

  if (input.auditores_ids.length > 0) {
    await prisma.actividadAuditor.createMany({
      data: input.auditores_ids.map((auditorId) => ({
        actividad_id: actividadId,
        auditor_id: auditorId,
      })),
    });
  }

  const resultadosSubs: Array<{
    fecha_inicio: Date;
    fecha_termino: Date;
    estado_operativo: EstadoSubActividad;
  }> = [];

  for (const subInput of input.sub_actividades) {
    const res = await crearSubactividadConCadena(ctx, actividadId, subInput);
    resultadosSubs.push(res);
  }

  const minInicio = new Date(
    Math.min(...resultadosSubs.map((s) => s.fecha_inicio.getTime())),
  );
  const maxTermino = new Date(
    Math.max(...resultadosSubs.map((s) => s.fecha_termino.getTime())),
  );

  let porcentajeGlobal = 0.0;
  if (ctx.poaEstado === EstadoPoa.AUTORIZADO) {
    const concluidas = resultadosSubs.filter(
      (s) => s.estado_operativo === EstadoSubActividad.CONCLUIDA,
    ).length;
    porcentajeGlobal =
      Math.round(((concluidas * 100) / resultadosSubs.length) * 100) / 100;
  }

  await prisma.actividad.update({
    where: { id: actividadId },
    data: {
      fecha_inicio: minInicio,
      fecha_termino: maxTermino,
      porcentaje_global: porcentajeGlobal,
    },
  });
};

// ==========================================
// SIEMBRA PRINCIPAL
// ==========================================
async function main(): Promise<void> {
  console.log('🚀 Iniciando siembra maestra Multi-Jefa de Silverback...');
  const hoy = new Date();
  const anioActual = hoy.getFullYear();
  const anioAnterior = anioActual - 1;

  // -------------------------------------------------------------------------
  // 1. LIMPIEZA EN ORDEN INVERSO ESTRICTO DE LLAVES FORÁNEAS (IDEMPOTENCIA)
  // -------------------------------------------------------------------------
  console.log('🧹 Limpiando base de datos en orden inverso de dependencias...');
  await prisma.bitacoraSeguridad.deleteMany();
  await prisma.historialAsignacionCentro.deleteMany();
  await prisma.tokenRecuperacion.deleteMany();
  await prisma.invitacionUsuario.deleteMany();
  await prisma.sesionUsuario.deleteMany();
  await prisma.observacion.deleteMany();
  await prisma.evidencia.deleteMany();
  await prisma.entregaSubActividad.deleteMany();
  await prisma.subActividad.deleteMany();
  await prisma.actividadAuditor.deleteMany();
  await prisma.actividad.deleteMany();
  await prisma.poa.deleteMany();
  await prisma.bancoSubActividad.deleteMany();
  await prisma.bancoActividad.deleteMany();
  await prisma.auditor.deleteMany();
  await prisma.contralor.deleteMany();
  await prisma.jefa.deleteMany();
  await prisma.usuario.deleteMany();
  await prisma.centroUniversitario.deleteMany();

  const passwordHash = await bcrypt.hash('Admin123!', 10);

  // -------------------------------------------------------------------------
  // 2. CONTRALOR GENERAL Y JEFATURAS (PARA ASIGNAR CentroUniversitario.jefa_id)
  // -------------------------------------------------------------------------
  console.log('👥 Creando Contralor General y Jefaturas...');
  const usuarioContralorGeneral = await prisma.usuario.create({
    data: {
      id: SEED_IDS.usuarios.contralorGeneral,
      nombre_completo: 'Mtro. Ernesto Guzmán Herrera',
      correo: 'admin@contraloria.udg.mx',
      password_encriptada: passwordHash,
      rol: RolUsuario.CONTRALOR_GENERAL,
      estado: EstadoUsuario.ACTIVO,
    },
  });

  const usuarioJefa1 = await prisma.usuario.create({
    data: {
      id: SEED_IDS.usuarios.jefa1,
      nombre_completo: 'Dra. Carmen Patricia Rosas López',
      correo: 'jefa@contraloria.udg.mx',
      password_encriptada: passwordHash,
      rol: RolUsuario.JEFA,
      estado: EstadoUsuario.ACTIVO,
      jefa: { create: {} },
    },
    include: { jefa: true },
  });
  const jefa1Id = usuarioJefa1.jefa!.id;

  const usuarioJefa2 = await prisma.usuario.create({
    data: {
      id: SEED_IDS.usuarios.jefa2,
      nombre_completo: 'Mtra. Elena Vázquez Morales',
      correo: 'jefa2@contraloria.udg.mx',
      password_encriptada: passwordHash,
      rol: RolUsuario.JEFA,
      estado: EstadoUsuario.ACTIVO,
      jefa: { create: {} },
    },
    include: { jefa: true },
  });
  const jefa2Id = usuarioJefa2.jefa!.id;

  // -------------------------------------------------------------------------
  // 3. CENTROS UNIVERSITARIOS (JEFA_1: CUCEI, CUVALLES, CUCEA vacante; JEFA_2: CUCS, CUCSH, CUTONALA)
  // -------------------------------------------------------------------------
  console.log('🏫 Creando Centros Universitarios con jurisdicción por jefa_id...');
  const cucei = await prisma.centroUniversitario.create({
    data: {
      id: SEED_IDS.centros.cucei,
      clave: 'CUCEI',
      nombre: 'Centro Universitario de Ciencias Exactas e Ingenierías',
      jefa_id: jefa1Id,
    },
  });
  const cuvalles = await prisma.centroUniversitario.create({
    data: {
      id: SEED_IDS.centros.cuvalles,
      clave: 'CUVALLES',
      nombre: 'Centro Universitario de los Valles',
      jefa_id: jefa1Id,
    },
  });
  const cucea = await prisma.centroUniversitario.create({
    data: {
      id: SEED_IDS.centros.cucea,
      clave: 'CUCEA',
      nombre: 'Centro Universitario de Ciencias Económico Administrativas',
      jefa_id: jefa1Id,
    },
  });
  const cucs = await prisma.centroUniversitario.create({
    data: {
      id: SEED_IDS.centros.cucs,
      clave: 'CUCS',
      nombre: 'Centro Universitario de Ciencias de la Salud',
      jefa_id: jefa2Id,
    },
  });
  const cucsh = await prisma.centroUniversitario.create({
    data: {
      id: SEED_IDS.centros.cucsh,
      clave: 'CUCSH',
      nombre: 'Centro Universitario de Ciencias Sociales y Humanidades',
      jefa_id: jefa2Id,
    },
  });
  const cutonala = await prisma.centroUniversitario.create({
    data: {
      id: SEED_IDS.centros.cutonala,
      clave: 'CUTONALA',
      nombre: 'Centro Universitario de Tonalá',
      jefa_id: jefa2Id,
    },
  });

  // -------------------------------------------------------------------------
  // 3b. CONTRALORES Y AUDITORES (ADSCRITOS A CentroUniversitario)
  // -------------------------------------------------------------------------
  console.log('👥 Creando Contralores y Auditores...');
  // Contralores Jurisdicción JEFA_1
  const contralorCucei = await prisma.usuario.create({
    data: {
      id: SEED_IDS.usuarios.contralorCucei,
      nombre_completo: 'Mtro. Héctor Alejandro Navarro Gómez',
      correo: 'contralor.cucei@udg.mx',
      password_encriptada: passwordHash,
      rol: RolUsuario.CONTRALOR,
      estado: EstadoUsuario.ACTIVO,
      contralor: { create: { centro_id: cucei.id } },
    },
    include: { contralor: true },
  });
  const contralorCuvalles = await prisma.usuario.create({
    data: {
      id: SEED_IDS.usuarios.contralorCuvalles,
      nombre_completo: 'Mtra. Sofía Morales Castañeda',
      correo: 'contralor.cuvalles@udg.mx',
      password_encriptada: passwordHash,
      rol: RolUsuario.CONTRALOR,
      estado: EstadoUsuario.ACTIVO,
      contralor: { create: { centro_id: cuvalles.id } },
    },
    include: { contralor: true },
  });
  // Contralor INACTIVO (ex titular de CUCEA, entregas históricas preservadas vía enviado_por_usuario_id)
  const contralorCucea = await prisma.usuario.create({
    data: {
      id: SEED_IDS.usuarios.contralorCucea,
      nombre_completo: 'Lic. Valeria Domínguez Reyes',
      correo: 'contralor.cucea@udg.mx',
      password_encriptada: passwordHash,
      rol: RolUsuario.CONTRALOR,
      estado: EstadoUsuario.INACTIVO,
      fecha_baja: subDays(hoy, 30),
      motivo_baja: 'Fin de periodo administrativo (seed Sprint 4).',
      contralor: { create: { centro_id: null } },
    },
    include: { contralor: true },
  });

  // Contralores Jurisdicción JEFA_2
  const contralorCucs = await prisma.usuario.create({
    data: {
      id: SEED_IDS.usuarios.contralorCucs,
      nombre_completo: 'Dr. Roberto Mendoza Alatorre',
      correo: 'contralor.cucs@udg.mx',
      password_encriptada: passwordHash,
      rol: RolUsuario.CONTRALOR,
      estado: EstadoUsuario.ACTIVO,
      contralor: { create: { centro_id: cucs.id } },
    },
    include: { contralor: true },
  });
  const contralorCucsh = await prisma.usuario.create({
    data: {
      id: SEED_IDS.usuarios.contralorCucsh,
      nombre_completo: 'Mtro. Diego Armando Cabrera Soto',
      correo: 'contralor.cucsh@udg.mx',
      password_encriptada: passwordHash,
      rol: RolUsuario.CONTRALOR,
      estado: EstadoUsuario.ACTIVO,
      contralor: { create: { centro_id: cucsh.id } },
    },
    include: { contralor: true },
  });
  const contralorCutonala = await prisma.usuario.create({
    data: {
      id: SEED_IDS.usuarios.contralorCutonala,
      nombre_completo: 'Dra. Karla Beatriz Ochoa Paredes',
      correo: 'contralor.cutonala@udg.mx',
      password_encriptada: passwordHash,
      rol: RolUsuario.CONTRALOR,
      estado: EstadoUsuario.ACTIVO,
      contralor: { create: { centro_id: cutonala.id } },
    },
    include: { contralor: true },
  });

  // Contralor ACTIVO sin centro asignado (para probar /sin-centro y rotación)
  await prisma.usuario.create({
    data: {
      id: SEED_IDS.usuarios.contralorSinCentro,
      nombre_completo: 'Mtro. Alejandro Torres Pineda',
      correo: 'contralor.sincentro@udg.mx',
      password_encriptada: passwordHash,
      rol: RolUsuario.CONTRALOR,
      estado: EstadoUsuario.ACTIVO,
      contralor: { create: { centro_id: null } },
    },
  });

  // Auditores por Centro Universitario (estrictamente aislados por centro_id)
  const crearAuditor = async (
    id: string,
    nombre: string,
    correo: string,
    centroId: string,
  ): Promise<string> => {
    const u = await prisma.usuario.create({
      data: {
        id,
        nombre_completo: nombre,
        correo,
        password_encriptada: passwordHash,
        rol: RolUsuario.AUDITOR,
        estado: EstadoUsuario.ACTIVO,
        auditor: { create: { centro_id: centroId } },
      },
      include: { auditor: true },
    });
    return u.auditor!.id;
  };

  const audCucei1 = await crearAuditor(
    SEED_IDS.usuarios.auditorCucei1,
    'Lic. Fernando Gómez Ortiz',
    'auditor.cucei1@udg.mx',
    cucei.id,
  );
  const audCucei2 = await crearAuditor(
    SEED_IDS.usuarios.auditorCucei2,
    'Lic. Mariana Vargas Gil',
    'auditor.cucei2@udg.mx',
    cucei.id,
  );
  const audCuvalles = await crearAuditor(
    SEED_IDS.usuarios.auditorCuvalles,
    'Lic. Jorge Alberto Ruiz Peña',
    'auditor.cuvalles@udg.mx',
    cuvalles.id,
  );
  const audCucs = await crearAuditor(
    SEED_IDS.usuarios.auditorCucs,
    'Lic. Elena Patricia Flores Díaz',
    'auditor.cucs@udg.mx',
    cucs.id,
  );
  const audCucea1 = await crearAuditor(
    SEED_IDS.usuarios.auditorCucea1,
    'Lic. Andrés Salazar Márquez',
    'auditor.cucea1@udg.mx',
    cucea.id,
  );
  const audCucea2 = audCucea1;
  const audCucsh = await crearAuditor(
    SEED_IDS.usuarios.auditorCucsh,
    'Lic. Gabriela Ponce León',
    'auditor.cucsh@udg.mx',
    cucsh.id,
  );
  const audCutonala = await crearAuditor(
    SEED_IDS.usuarios.auditorCutonala,
    'Lic. Ricardo Méndez Velasco',
    'auditor.cutonala@udg.mx',
    cutonala.id,
  );

  // Historial inicial de asignaciones + Invitaciones PENDIENTE (US_08–US_13)
  await prisma.historialAsignacionCentro.createMany({
    data: [
      {
        usuario_id: contralorCucei.id,
        centro_id: cucei.id,
        rol: RolUsuario.CONTRALOR,
        fecha_inicio: subDays(hoy, 365),
        motivo: 'Asignación inicial (seed Sprint 4).',
        asignado_por_usuario_id: usuarioContralorGeneral.id,
      },
      {
        usuario_id: contralorCuvalles.id,
        centro_id: cuvalles.id,
        rol: RolUsuario.CONTRALOR,
        fecha_inicio: subDays(hoy, 365),
        motivo: 'Asignación inicial (seed Sprint 4).',
        asignado_por_usuario_id: usuarioContralorGeneral.id,
      },
      {
        usuario_id: contralorCucea.id,
        centro_id: cucea.id,
        rol: RolUsuario.CONTRALOR,
        fecha_inicio: subDays(hoy, 400),
        fecha_fin: subDays(hoy, 30),
        motivo: 'Baja lógica: CUCEA queda vacante bajo JEFA_1.',
        asignado_por_usuario_id: usuarioContralorGeneral.id,
      },
      {
        usuario_id: contralorCucs.id,
        centro_id: cucs.id,
        rol: RolUsuario.CONTRALOR,
        fecha_inicio: subDays(hoy, 365),
        motivo: 'Asignación inicial (seed Sprint 4).',
        asignado_por_usuario_id: usuarioContralorGeneral.id,
      },
      {
        usuario_id: contralorCucsh.id,
        centro_id: cucsh.id,
        rol: RolUsuario.CONTRALOR,
        fecha_inicio: subDays(hoy, 365),
        motivo: 'Asignación inicial (seed Sprint 4).',
        asignado_por_usuario_id: usuarioContralorGeneral.id,
      },
      {
        usuario_id: contralorCutonala.id,
        centro_id: cutonala.id,
        rol: RolUsuario.CONTRALOR,
        fecha_inicio: subDays(hoy, 365),
        motivo: 'Asignación inicial (seed Sprint 4).',
        asignado_por_usuario_id: usuarioContralorGeneral.id,
      },
    ],
  });

  await prisma.invitacionUsuario.createMany({
    data: [
      {
        correo: 'nuevo.contralor.cucea@udg.mx',
        nombre_completo: 'Mtra. Laura Sánchez Herrera',
        rol: RolUsuario.CONTRALOR,
        centro_id: cucea.id,
        estado: EstadoInvitacion.PENDIENTE,
        token_hash: createHash('sha256')
          .update('seed-invitacion-contralor-cucea-token')
          .digest('hex'),
        expira_en: addDays(hoy, 7),
        invitado_por_usuario_id: usuarioJefa1.id,
      },
      {
        correo: 'nuevo.auditor.cucei@udg.mx',
        nombre_completo: 'Lic. Diego Ramos Castañeda',
        rol: RolUsuario.AUDITOR,
        centro_id: cucei.id,
        estado: EstadoInvitacion.PENDIENTE,
        token_hash: createHash('sha256')
          .update('seed-invitacion-auditor-cucei-token')
          .digest('hex'),
        expira_en: addDays(hoy, 7),
        invitado_por_usuario_id: usuarioJefa1.id,
      },
    ],
  });

  // -------------------------------------------------------------------------
  // 4. BANCO DE ACTIVIDADES (PLANTILLAS)
  // -------------------------------------------------------------------------
  console.log('📚 Sembrando catálogo del Banco de Actividades...');
  const bancoObra = await prisma.bancoActividad.create({
    data: {
      titulo:
        'Auditoría al Rubro de Obra Pública y Mantenimiento de Infraestructura',
      justificacion_plantilla:
        'Verificar el estricto apego a la normatividad en la ejecución y comprobación de obras universitarias.',
      objetivo_gen_plantilla:
        'Asegurar la debida aplicación de los recursos destinados a infraestructura.',
      objetivos_part_plantilla:
        '- Revisión de contratos y convenios.\n- Inspección física de avances.\n- Compulsa de finiquitos.',
      metas_plantilla:
        'Emisión de 1 informe integral de obra pública por semestre.',
      indicadores:
        'Porcentaje de estimaciones auditadas vs tramitadas (Meta: 100%).',
      sub_actividades_sugeridas: {
        create: [
          {
            descripcion:
              'Revisión documental de expedientes unitarios y contratos de obra',
            tipo_sugerido: TipoActividad.AUDITORIA,
          },
          {
            descripcion:
              'Inspección física y levantamiento fotográfico de avances de obra',
            tipo_sugerido: TipoActividad.AUDITORIA,
          },
          {
            descripcion:
              'Revisión y compulsa de números generadores y finiquitos',
            tipo_sugerido: TipoActividad.REVISION,
          },
        ],
      },
    },
    include: { sub_actividades_sugeridas: true },
  });

  const bancoActivoFijo = await prisma.bancoActividad.create({
    data: {
      titulo: 'Auditoría de Control Interno y Registro de Activo Fijo',
      justificacion_plantilla:
        'Garantizar la salvaguarda y registro fidedigno de los bienes patrimoniales.',
      objetivo_gen_plantilla:
        'Constatar la existencia física y vigencia de resguardos de bienes muebles.',
      objetivos_part_plantilla:
        '- Cotejo de inventarios contra contabilidad.\n- Verificación física aleatoria.',
      metas_plantilla: 'Revisión del 100% de bienes de alto valor.',
      indicadores: 'Tasa de bienes conciliados respecto al padrón oficial.',
      sub_actividades_sugeridas: {
        create: [
          {
            descripcion:
              'Cruce del padrón de activo fijo contra registros en pólizas contables',
            tipo_sugerido: TipoActividad.REVISION,
          },
          {
            descripcion:
              'Verificación de resguardos patrimoniales del laboratorio',
            tipo_sugerido: TipoActividad.REVISION,
          },
        ],
      },
    },
    include: { sub_actividades_sugeridas: true },
  });

  const bancoAsistencia = await prisma.bancoActividad.create({
    data: {
      titulo: 'Control de Asistencias del Personal Académico',
      justificacion_plantilla:
        'Confirmar que las cargas docentes asignadas se cumplan en tiempo y forma.',
      objetivo_gen_plantilla:
        'Validar el cumplimiento de horarios frente a grupo y actas departamentales.',
      objetivos_part_plantilla:
        '- Cruce de registros biométricos.\n- Verificación de reportes físicos y digitales.',
      metas_plantilla: 'Auditar el 100% de las divisiones académicas.',
      indicadores:
        'Índice de cumplimiento de asistencia académica (Meta: >= 95%).',
      sub_actividades_sugeridas: {
        create: [
          {
            descripcion:
              'Verificación de reportes de asistencia en formato físico y digital',
            tipo_sugerido: TipoActividad.AUDITORIA,
          },
          {
            descripcion:
              'Extracción de registros biométricos y conciliación de incidencias',
            tipo_sugerido: TipoActividad.REVISION,
          },
        ],
      },
    },
    include: { sub_actividades_sugeridas: true },
  });

  const bancoFondoRevolvente = await prisma.bancoActividad.create({
    data: {
      titulo:
        'Auditoría Financiera al Manejo de Fondos Revolventes y Caja Chica',
      justificacion_plantilla:
        'Comprobar la debida aplicación, custodia y comprobación fiscal de los fondos revolventes.',
      objetivo_gen_plantilla:
        'Asegurar el cumplimiento de los lineamientos del gasto menor.',
      objetivos_part_plantilla:
        '- Arqueos sorpresivos de efectivo.\n- Validación de CFDI ante el SAT.',
      metas_plantilla: 'Realizar al menos 2 arqueos por ejercicio.',
      indicadores: 'Porcentaje de comprobaciones solventadas sin observación.',
      sub_actividades_sugeridas: {
        create: [
          {
            descripcion: 'Arqueo sorpresivo de valores y corte de caja chica',
            tipo_sugerido: TipoActividad.AUDITORIA,
          },
          {
            descripcion:
              'Validación fiscal SAT y normatividad de facturación del fondo',
            tipo_sugerido: TipoActividad.REVISION,
          },
        ],
      },
    },
    include: { sub_actividades_sugeridas: true },
  });

  // -------------------------------------------------------------------------
  // 5. POAs DE AMBAS JURISDICCIONES
  // -------------------------------------------------------------------------
  console.log('📋 Generando POAs Multi-Jefa...');
  const poaCuceiActual = await prisma.poa.create({
    data: {
      anio_fiscal: anioActual,
      estado: EstadoPoa.AUTORIZADO,
      contralor_id: contralorCucei.contralor!.id,
      centro_id: cucei.id,
      fecha_aprobado: subDays(hoy, 75),
      mensaje_resolucion: `Plan Operativo Anual ${anioActual} autorizado formalmente por la Jefatura 1.`,
      ultima_secuencia_actividad: 8,
    },
  });

  const poaCuceiAnterior = await prisma.poa.create({
    data: {
      anio_fiscal: anioAnterior,
      estado: EstadoPoa.AUTORIZADO,
      contralor_id: contralorCucei.contralor!.id,
      centro_id: cucei.id,
      fecha_aprobado: fechaAnioAnterior(anioAnterior, 0, 15),
      mensaje_resolucion: `POA ${anioAnterior} autorizado para su ejercicio fiscal.`,
      ultima_secuencia_actividad: 1,
    },
  });

  const poaCuvallesActual = await prisma.poa.create({
    data: {
      anio_fiscal: anioActual,
      estado: EstadoPoa.EN_REVISION,
      contralor_id: contralorCuvalles.contralor!.id,
      centro_id: cuvalles.id,
      ultima_secuencia_actividad: 2,
    },
  });

  const poaCucsActual = await prisma.poa.create({
    data: {
      anio_fiscal: anioActual,
      estado: EstadoPoa.DEVUELTA,
      contralor_id: contralorCucs.contralor!.id,
      centro_id: cucs.id,
      fecha_devolucion: subDays(hoy, 5),
      mensaje_resolucion:
        'Se devuelve el POA debido a inconsistencias en los indicadores cuantitativos de laboratorios clínicos.',
      ultima_secuencia_actividad: 1,
    },
  });

  // POAs CUCEA (vacante bajo JEFA_1, histórico enviado por Contralor INACTIVO)
  const poaCuceaActual = await prisma.poa.create({
    data: {
      anio_fiscal: anioActual,
      estado: EstadoPoa.AUTORIZADO,
      contralor_id: null,
      centro_id: cucea.id,
      fecha_aprobado: subDays(hoy, 68),
      mensaje_resolucion: `Plan Operativo Anual ${anioActual} autorizado formalmente por la Jefatura 1 (centro actualmente vacante).`,
      ultima_secuencia_actividad: 4,
    },
  });

  const poaCuceaAnterior = await prisma.poa.create({
    data: {
      anio_fiscal: anioAnterior,
      estado: EstadoPoa.AUTORIZADO,
      contralor_id: contralorCucea.contralor!.id,
      centro_id: cucea.id,
      fecha_aprobado: fechaAnioAnterior(anioAnterior, 0, 20),
      mensaje_resolucion: `POA ${anioAnterior} autorizado para CUCEA.`,
      ultima_secuencia_actividad: 1,
    },
  });

  const poaCucshActual = await prisma.poa.create({
    data: {
      anio_fiscal: anioActual,
      estado: EstadoPoa.AUTORIZADO,
      contralor_id: contralorCucsh.contralor!.id,
      centro_id: cucsh.id,
      fecha_aprobado: subDays(hoy, 60),
      mensaje_resolucion: `Plan Operativo Anual ${anioActual} autorizado formalmente para CUCSH.`,
      ultima_secuencia_actividad: 2,
    },
  });

  const poaCutonalaActual = await prisma.poa.create({
    data: {
      anio_fiscal: anioActual,
      estado: EstadoPoa.EN_REVISION,
      contralor_id: contralorCutonala.contralor!.id,
      centro_id: cutonala.id,
      ultima_secuencia_actividad: 1,
    },
  });

  // -------------------------------------------------------------------------
  // 6. ACTIVIDADES Y SUBACTIVIDADES — JURISDICCIÓN JEFA_1 (CUCEI 2026)
  // -------------------------------------------------------------------------
  console.log(
    '⚡ Sembrando CUCEI 2026 (incluye 4 casos canónicos de spec.md §1)...',
  );
  const ctxCucei2026: PoaContextoSeed = {
    poaId: poaCuceiActual.id,
    poaEstado: EstadoPoa.AUTORIZADO,
    anioFiscal: anioActual,
    centroClave: 'CUCEI',
    jefaUsuarioId: SEED_IDS.usuarios.jefa1,
    enviadoPorUsuarioId: SEED_IDS.usuarios.contralorCucei,
  };

  // Act 001: Caso (a) AUDITORIA V1 EN_REVISION + Sub DEVUELTA CRITICO
  await crearActividadConSubactividades(ctxCucei2026, {
    folio: '001',
    titulo: 'Auditoría Financiera y Arqueo al Fondo Revolvente de Rectoría',
    justificacion:
      'Verificar el uso de efectivo y comprobación fiscal del fondo revolvente.',
    objetivo_general:
      'Comprobar que las erogaciones se apeguen al tabulador autorizado.',
    objetivos_part:
      '- Ejecución de arqueos.\n- Validación de CFDI ante el SAT.',
    meta_proyecto: 'Concluir el 100% de la revisión del ejercicio.',
    indicadores: 'Porcentaje de partidas comprobadas debidamente.',
    es_rezago: false,
    banco_actividad_id: bancoFondoRevolvente.id,
    auditores_ids: [audCucei1],
    sub_actividades: [
      {
        id: SEED_IDS.subactividades.casoAAuditoriaV1EnRevision,
        numero_orden: '1.1',
        descripcion_tarea:
          'Arqueo sorpresivo de valores y corte de caja chica (Caso A: V1 limpia)',
        estado_operativo: EstadoSubActividad.EN_REVISION,
        tipo: TipoActividad.AUDITORIA,
        fecha_inicio: subDays(hoy, 25),
        fecha_termino: addDays(hoy, 3), // PRECAUCION
        banco_sub_actividad_id:
          bancoFondoRevolvente.sub_actividades_sugeridas[0].id,
        entregas: [
          {
            id: SEED_IDS.entregas.casoAV1,
            version: 1,
            estado_dictamen: EstadoDictamen.EN_REVISION,
            comentarios_entrega:
              'Primera entrega con acta de arqueo firmada y cédula de conciliación bancaria.',
            comentario_dictamen: null,
            fecha_envio: subDays(hoy, 1),
            fecha_dictamen: null,
            evidencias: [
              {
                nombre_original: 'acta_arqueo_fondo_revolvente_v1.pdf',
                peso_bytes: 2145600,
                tipo_mime: MIME.PDF,
                fecha_creacion: subDays(hoy, 1),
              },
              {
                nombre_original: 'cedula_conciliacion_efectivo_v1.xlsx',
                peso_bytes: 845120,
                tipo_mime: MIME.XLSX,
                fecha_creacion: subDays(hoy, 1),
              },
            ],
            observaciones: [],
          },
        ],
      },
      {
        numero_orden: '1.2',
        descripcion_tarea:
          'Validación fiscal SAT y normatividad de facturación del fondo',
        estado_operativo: EstadoSubActividad.DEVUELTA,
        tipo: TipoActividad.REVISION,
        fecha_inicio: subDays(hoy, 35),
        fecha_termino: subDays(hoy, 5), // CRITICO
        banco_sub_actividad_id:
          bancoFondoRevolvente.sub_actividades_sugeridas[1].id,
        entregas: [
          {
            version: 1,
            estado_dictamen: EstadoDictamen.DEVUELTA_CON_OBSERVACIONES,
            comentarios_entrega:
              'Entrega preliminar de validación fiscal de comprobantes.',
            comentario_dictamen:
              'Se devuelven los comprobantes por inconsistencias en CFDI y sellos ilegibles.',
            fecha_envio: subDays(hoy, 10),
            fecha_dictamen: subDays(hoy, 6),
            evidencias: [
              {
                nombre_original: 'reporte_sat_preliminar_v1.pdf',
                peso_bytes: 1823400,
                tipo_mime: MIME.PDF,
                fecha_creacion: subDays(hoy, 10),
              },
            ],
            observaciones: [
              {
                numero_secuencia: 1,
                descripcion:
                  'Existen 3 facturas con estatus de cancelación ante el portal del SAT.',
                estado_solvencia: 'NO_SOLVENTADA',
                version_origen: 1,
                version_solventada: null,
              },
              {
                numero_secuencia: 2,
                descripcion:
                  'Las representaciones impresas de 2 pólizas presentan sello digital parcialmente legible.',
                estado_solvencia: 'PARCIALMENTE_SOLVENTADA',
                version_origen: 1,
                version_solventada: null,
              },
            ],
          },
        ],
      },
    ],
  });

  // Act 002: Caso (c) REVISION V1 EN_REVISION + Sub CONCLUIDA limpia
  await crearActividadConSubactividades(ctxCucei2026, {
    folio: '002',
    titulo: 'Revisión al Inventario de Bienes Muebles',
    justificacion:
      'Garantizar la correcta asignación y vigencia de resguardos patrimoniales.',
    objetivo_general:
      'Constatar la existencia física de bienes en laboratorios.',
    objetivos_part: '- Cotejo de padrón.\n- Validación de resguardos firmados.',
    meta_proyecto: 'Inspeccionar el 100% de laboratorios de ingeniería.',
    indicadores: 'Porcentaje de resguardos actualizados.',
    es_rezago: false,
    banco_actividad_id: bancoActivoFijo.id,
    auditores_ids: [audCucei2],
    sub_actividades: [
      {
        numero_orden: '2.1',
        descripcion_tarea:
          'Cruce del padrón de activo fijo contra registros en pólizas contables',
        estado_operativo: EstadoSubActividad.CONCLUIDA,
        tipo: TipoActividad.REVISION,
        fecha_inicio: subDays(hoy, 28),
        fecha_termino: addDays(hoy, 15), // A_TIEMPO
        banco_sub_actividad_id: bancoActivoFijo.sub_actividades_sugeridas[0].id,
        entregas: [
          {
            version: 1,
            estado_dictamen: EstadoDictamen.APROBADA,
            comentarios_entrega:
              'Conciliación contable de bienes patrimoniales sin discrepancias.',
            comentario_dictamen:
              'Conciliación aprobada conforme al padrón institucional vigente.',
            autorizada_con_pendientes: false,
            fecha_envio: subDays(hoy, 7),
            fecha_dictamen: subDays(hoy, 4),
            evidencias: [
              {
                nombre_original: 'conciliacion_activo_fijo_v1.pdf',
                peso_bytes: 2890100,
                tipo_mime: MIME.PDF,
                fecha_creacion: subDays(hoy, 7),
              },
              {
                nombre_original: 'padron_conciliado_oficial.xlsx',
                peso_bytes: 3510000,
                tipo_mime: MIME.XLSX,
                fecha_creacion: subDays(hoy, 7),
              },
            ],
            observaciones: [],
          },
        ],
      },
      {
        id: SEED_IDS.subactividades.casoCRevisionV1EnRevision,
        numero_orden: '2.2',
        descripcion_tarea:
          'Verificación de resguardos patrimoniales del laboratorio (Caso C: Revisión V1)',
        estado_operativo: EstadoSubActividad.EN_REVISION,
        tipo: TipoActividad.REVISION,
        fecha_inicio: subDays(hoy, 10),
        fecha_termino: addDays(hoy, 14), // A_TIEMPO
        banco_sub_actividad_id: bancoActivoFijo.sub_actividades_sugeridas[1].id,
        entregas: [
          {
            id: SEED_IDS.entregas.casoCV1,
            version: 1,
            estado_dictamen: EstadoDictamen.EN_REVISION,
            comentarios_entrega:
              'Primera entrega con los resguardos firmados del laboratorio.',
            comentario_dictamen: null,
            fecha_envio: subDays(hoy, 1),
            fecha_dictamen: null,
            evidencias: [
              {
                id: SEED_IDS.evidencias.casoCV1Pdf,
                nombre_original: 'resguardos_laboratorio_v1.pdf',
                peso_bytes: 1258291,
                tipo_mime: MIME.PDF,
                fecha_creacion: subDays(hoy, 1),
              },
            ],
            observaciones: [],
          },
        ],
      },
    ],
  });

  // Act 003: Estados SIN_EMPEZAR, SOLICITADO y EN_PROGRESO (con buzón BORRADOR/PENDIENTE)
  await crearActividadConSubactividades(ctxCucei2026, {
    folio: '003',
    titulo:
      'Supervisión de Obra Pública: Remodelación de Laboratorios de Química',
    justificacion:
      'Verificar el avance físico y financiero del contrato de remodelación.',
    objetivo_general:
      'Comprobar la calidad de los materiales y tiempos contratados.',
    objetivos_part: '- Inspección ocular.\n- Cotejo de números generadores.',
    meta_proyecto: 'Emisión del informe técnico de supervisión física.',
    indicadores: 'Porcentaje de estimaciones validadas.',
    es_rezago: false,
    banco_actividad_id: bancoObra.id,
    auditores_ids: [audCucei1, audCucei2],
    sub_actividades: [
      {
        numero_orden: '3.1',
        descripcion_tarea:
          'Inspección ocular y levantamiento fotográfico de avances de obra',
        estado_operativo: EstadoSubActividad.EN_PROGRESO,
        tipo: TipoActividad.AUDITORIA,
        fecha_inicio: subDays(hoy, 18),
        fecha_termino: addDays(hoy, 2), // PRECAUCION
        banco_sub_actividad_id: bancoObra.sub_actividades_sugeridas[1].id,
        evidencias_buzon: [
          {
            nombre_original: 'reporte_fotografico_preliminar.docx',
            peso_bytes: 4200150,
            tipo_mime: MIME.DOCX,
            estado: 'BORRADOR',
            fecha_creacion: subDays(hoy, 2),
          },
          {
            nombre_original: 'planos_arquitectonicos_modificados.pdf',
            peso_bytes: 8450100,
            tipo_mime: MIME.PDF,
            estado: 'PENDIENTE',
            fecha_creacion: subDays(hoy, 1),
          },
        ],
      },
      {
        numero_orden: '3.2',
        descripcion_tarea:
          'Revisión y compulsa de números generadores y finiquito de obra',
        estado_operativo: EstadoSubActividad.SOLICITADO,
        tipo: TipoActividad.REVISION,
        fecha_inicio: subDays(hoy, 10),
        fecha_termino: addDays(hoy, 4), // PRECAUCION
        banco_sub_actividad_id: bancoObra.sub_actividades_sugeridas[2].id,
      },
      {
        numero_orden: '3.3',
        descripcion_tarea:
          'Elaboración de actas de entrega-recepción de infraestructura',
        estado_operativo: EstadoSubActividad.SIN_EMPEZAR,
        tipo: TipoActividad.AUDITORIA,
        fecha_inicio: addDays(hoy, 2),
        fecha_termino: addDays(hoy, 16), // A_TIEMPO
      },
    ],
  });

  // Act 004: Caso (d) CONCLUIDA con salvedades + Sub DEVUELTA V2 con buzón BORRADOR
  await crearActividadConSubactividades(ctxCucei2026, {
    folio: '004',
    titulo: 'Auditoría a Expedientes de Adquisiciones y Compras Directas',
    justificacion:
      'Validar la legalidad de adjudicaciones directas y cuadros comparativos.',
    objetivo_general:
      'Asegurar el cumplimiento de la Ley de Compras Gubernamentales.',
    objetivos_part:
      '- Revisión de cotizaciones.\n- Verificación de entregas en almacén.',
    meta_proyecto: 'Revisar el 100% de compras directas del primer semestre.',
    indicadores: 'Porcentaje de expedientes integrados correctamente.',
    es_rezago: false,
    auditores_ids: [audCucei1],
    sub_actividades: [
      {
        id: SEED_IDS.subactividades.casoDConcluidaSalvedades,
        numero_orden: '4.1',
        descripcion_tarea:
          'Revisión de expedientes unitarios de adjudicación directa (Caso D: Salvedades)',
        estado_operativo: EstadoSubActividad.CONCLUIDA,
        tipo: TipoActividad.AUDITORIA,
        fecha_inicio: subDays(hoy, 32),
        fecha_termino: addDays(hoy, 12), // A_TIEMPO
        entregas: [
          {
            id: SEED_IDS.entregas.casoDV1,
            version: 1,
            estado_dictamen: EstadoDictamen.DEVUELTA_CON_OBSERVACIONES,
            comentarios_entrega:
              'Envío inicial de expedientes de compras directas.',
            comentario_dictamen:
              'Se detectan omisiones en cuadros comparativos y sellos de coordinación; favor de subsanar.',
            fecha_envio: subDays(hoy, 14),
            fecha_dictamen: subDays(hoy, 11),
            evidencias: [
              {
                nombre_original: 'expedientes_compras_v1.pdf',
                peso_bytes: 2300400,
                tipo_mime: MIME.PDF,
                fecha_creacion: subDays(hoy, 14),
              },
            ],
            observaciones: [
              {
                numero_secuencia: 1,
                descripcion:
                  'Falta firma del comité en el cuadro comparativo del lote 3.',
                estado_solvencia: 'NO_SOLVENTADA',
                version_origen: 1,
                version_solventada: null,
              },
              {
                numero_secuencia: 2,
                descripcion:
                  'Falta sello físico de recepción de la Coordinación de Compras.',
                estado_solvencia: 'NO_SOLVENTADA',
                version_origen: 1,
                version_solventada: null,
              },
            ],
          },
          {
            id: SEED_IDS.entregas.casoDV2,
            version: 2,
            estado_dictamen: EstadoDictamen.APROBADA,
            comentarios_entrega:
              'Se adjunta cuadro comparativo firmado y oficio de trámite del sello de coordinación.',
            comentario_dictamen:
              'Se autoriza el cierre por término del ejercicio fiscal; el sello faltante de coordinación se turnará mediante oficio complementario.',
            autorizada_con_pendientes: true,
            fecha_envio: subDays(hoy, 3),
            fecha_dictamen: subDays(hoy, 1),
            evidencias: [
              {
                nombre_original: 'expedientes_compras_v2.pdf',
                peso_bytes: 2740100,
                tipo_mime: MIME.PDF,
                fecha_creacion: subDays(hoy, 3),
              },
            ],
            observaciones: [
              {
                numero_secuencia: 1,
                descripcion:
                  'Cuadro comparativo del lote 3 debidamente firmado por el comité.',
                estado_solvencia: 'SOLVENTADA',
                version_origen: 1,
                version_solventada: 2,
              },
              {
                numero_secuencia: 2,
                descripcion:
                  'Queda pendiente únicamente el sello físico de coordinación, turnado por oficio.',
                estado_solvencia: 'PARCIALMENTE_SOLVENTADA',
                version_origen: 1,
                version_solventada: null,
              },
            ],
          },
        ],
      },
      {
        numero_orden: '4.2',
        descripcion_tarea:
          'Compulsa de entradas de almacén contra facturas pagadas',
        estado_operativo: EstadoSubActividad.DEVUELTA,
        tipo: TipoActividad.REVISION,
        fecha_inicio: subDays(hoy, 28),
        fecha_termino: subDays(hoy, 3), // CRITICO
        entregas: [
          {
            version: 1,
            estado_dictamen: EstadoDictamen.DEVUELTA_CON_OBSERVACIONES,
            comentarios_entrega: 'Primera entrega de vales de almacén.',
            comentario_dictamen:
              'Faltan anexos de recepción y relación de folios.',
            fecha_envio: subDays(hoy, 16),
            fecha_dictamen: subDays(hoy, 12),
            evidencias: [
              {
                nombre_original: 'vales_almacen_v1.pdf',
                peso_bytes: 1650000,
                tipo_mime: MIME.PDF,
                fecha_creacion: subDays(hoy, 16),
              },
            ],
            observaciones: [
              {
                numero_secuencia: 1,
                descripcion: 'Adjuntar carátula resumen de vales de entrada.',
                estado_solvencia: 'NO_SOLVENTADA',
                version_origen: 1,
                version_solventada: null,
              },
              {
                numero_secuencia: 2,
                descripcion:
                  'Cruzar folio de factura con orden de compra en la hoja 2.',
                estado_solvencia: 'NO_SOLVENTADA',
                version_origen: 1,
                version_solventada: null,
              },
            ],
          },
          {
            version: 2,
            estado_dictamen: EstadoDictamen.DEVUELTA_CON_OBSERVACIONES,
            comentarios_entrega:
              'Se integra carátula resumen y avance de cruce.',
            comentario_dictamen:
              'Carátula atendida; resta completar el cruce de folios de la recomendación #2.',
            fecha_envio: subDays(hoy, 7),
            fecha_dictamen: subDays(hoy, 4),
            evidencias: [
              {
                nombre_original: 'vales_almacen_v2.xlsx',
                peso_bytes: 980400,
                tipo_mime: MIME.XLSX,
                fecha_creacion: subDays(hoy, 7),
              },
            ],
            observaciones: [
              {
                numero_secuencia: 1,
                descripcion: 'Adjuntar carátula resumen de vales de entrada.',
                estado_solvencia: 'SOLVENTADA',
                version_origen: 1,
                version_solventada: 2,
              },
              {
                numero_secuencia: 2,
                descripcion:
                  'Cruzar folio de factura con orden de compra en la hoja 2.',
                estado_solvencia: 'PARCIALMENTE_SOLVENTADA',
                version_origen: 1,
                version_solventada: null,
              },
            ],
          },
        ],
        evidencias_buzon: [
          {
            nombre_original: 'cruce_almacen_borrador_v3.xlsx',
            peso_bytes: 1024000,
            tipo_mime: MIME.XLSX,
            estado: 'BORRADOR',
            fecha_creacion: subDays(hoy, 1),
          },
        ],
      },
    ],
  });

  // Act 005: Caso (b) AUDITORIA V3 EN_REVISION (UUID canónico de openapi.yaml) + Sub 5.2 CONCLUIDA (50% -> 100%)
  await crearActividadConSubactividades(ctxCucei2026, {
    id: SEED_IDS.actividades.cuceiAct05,
    folio: '005',
    titulo: 'Control de Asistencias del Personal Académico',
    justificacion:
      'Constatar que el personal docente cumpla con sus horas de clase y asesorías asignadas.',
    objetivo_general:
      'Validar la asistencia docente frente a grupo y registros biométricos.',
    objetivos_part:
      '- Cruce de reportes departamentales.\n- Inspección de actas y firmas autógrafas.',
    meta_proyecto:
      'Revisión del 100% de la plantilla del Departamento de Computación.',
    indicadores: 'Índice de puntualidad y asistencia académica.',
    es_rezago: false,
    banco_actividad_id: bancoAsistencia.id,
    auditores_ids: [audCucei1],
    sub_actividades: [
      {
        id: SEED_IDS.subactividades.casoBAuditoriaV3EnRevision,
        numero_orden: '5.1',
        descripcion_tarea:
          'Verificación de reportes de asistencia en formato físico y digital',
        estado_operativo: EstadoSubActividad.EN_REVISION,
        tipo: TipoActividad.AUDITORIA,
        fecha_inicio: subDays(hoy, 30),
        fecha_termino: addDays(hoy, 3), // PRECAUCION ("Próximo a Vencer")
        banco_sub_actividad_id: bancoAsistencia.sub_actividades_sugeridas[0].id,
        entregas: [
          {
            id: SEED_IDS.entregas.casoBV1,
            version: 1,
            estado_dictamen: EstadoDictamen.DEVUELTA_CON_OBSERVACIONES,
            comentarios_entrega:
              'Primera entrega de actas departamentales y cédula de asistencias.',
            comentario_dictamen:
              'Se devuelven las actas por omisión de portada institucional y firmas autógrafas.',
            fecha_envio: subDays(hoy, 10),
            fecha_dictamen: subDays(hoy, 8),
            evidencias: [
              {
                nombre_original: 'actas_departamentales_v1.pdf',
                peso_bytes: 1380200,
                tipo_mime: MIME.PDF,
                fecha_creacion: subDays(hoy, 10),
              },
            ],
            observaciones: [
              {
                numero_secuencia: 1,
                descripcion:
                  'Falta incluir la portada institucional firmada en las actas departamentales.',
                estado_solvencia: 'NO_SOLVENTADA',
                version_origen: 1,
                version_solventada: null,
              },
              {
                numero_secuencia: 2,
                descripcion:
                  'No se adjuntaron las firmas autógrafas del departamento de Ciencias Computacionales.',
                estado_solvencia: 'NO_SOLVENTADA',
                version_origen: 1,
                version_solventada: null,
              },
            ],
          },
          {
            id: SEED_IDS.entregas.casoBV2,
            version: 2,
            estado_dictamen: EstadoDictamen.DEVUELTA_CON_OBSERVACIONES,
            comentarios_entrega:
              'Se adjuntan las actas corregidas con la portada institucional.',
            comentario_dictamen:
              'La portada quedó solventada; persisten las firmas de la observación #2 y el ajuste en la cédula #3.',
            fecha_envio: subDays(hoy, 6),
            fecha_dictamen: subDays(hoy, 4),
            evidencias: [
              {
                nombre_original: 'actas_departamentales_v2.pdf',
                peso_bytes: 1468006,
                tipo_mime: MIME.PDF,
                fecha_creacion: subDays(hoy, 6),
              },
              {
                nombre_original: 'cedula_asistencias_v2.xlsx',
                peso_bytes: 645120,
                tipo_mime: MIME.XLSX,
                fecha_creacion: subDays(hoy, 6),
              },
            ],
            observaciones: [
              {
                numero_secuencia: 1,
                descripcion:
                  'Falta incluir la portada institucional firmada en las actas departamentales.',
                estado_solvencia: 'SOLVENTADA',
                version_origen: 1,
                version_solventada: 2,
              },
              {
                numero_secuencia: 2,
                descripcion:
                  'No se adjuntaron las firmas autógrafas del departamento de Ciencias Computacionales.',
                estado_solvencia: 'NO_SOLVENTADA',
                version_origen: 1,
                version_solventada: null,
              },
              {
                numero_secuencia: 3,
                descripcion:
                  'Las fechas de corte en la pestaña 3 del Excel no coinciden con el periodo enero-marzo.',
                estado_solvencia: 'PARCIALMENTE_SOLVENTADA',
                version_origen: 2,
                version_solventada: null,
              },
            ],
          },
          {
            id: SEED_IDS.entregas.casoBV3,
            version: 3,
            estado_dictamen: EstadoDictamen.EN_REVISION,
            comentarios_entrega:
              'Se adjuntan las firmas solicitadas en la Observación #2 y se ajustó la pestaña 3 de la cédula Excel correspondiente a la Observación #3.',
            comentario_dictamen: null,
            fecha_envio: subDays(hoy, 1),
            fecha_dictamen: null,
            evidencias: [
              {
                id: SEED_IDS.evidencias.casoBV3Pdf,
                nombre_original: 'firmas_computacionales_corregido.pdf',
                peso_bytes: 2516582,
                tipo_mime: MIME.PDF,
                fecha_creacion: subDays(hoy, 1),
              },
              {
                id: SEED_IDS.evidencias.casoBV3Xlsx,
                nombre_original: 'cedula_asistencias_enero_marzo_v3.xlsx',
                peso_bytes: 696320,
                tipo_mime: MIME.XLSX,
                fecha_creacion: subDays(hoy, 1),
              },
            ],
            observaciones: [],
          },
        ],
      },
      {
        numero_orden: '5.2',
        descripcion_tarea:
          'Extracción de registros biométricos y conciliación de incidencias',
        estado_operativo: EstadoSubActividad.CONCLUIDA,
        tipo: TipoActividad.REVISION,
        fecha_inicio: subDays(hoy, 30),
        fecha_termino: addDays(hoy, 15), // A_TIEMPO
        banco_sub_actividad_id: bancoAsistencia.sub_actividades_sugeridas[1].id,
        entregas: [
          {
            version: 1,
            estado_dictamen: EstadoDictamen.DEVUELTA_CON_OBSERVACIONES,
            comentarios_entrega: 'Reporte preliminar de reloj biométrico.',
            comentario_dictamen:
              'Agregar justificación de incapacidades médicas del periodo.',
            fecha_envio: subDays(hoy, 15),
            fecha_dictamen: subDays(hoy, 12),
            evidencias: [
              {
                nombre_original: 'biometrico_v1.pdf',
                peso_bytes: 1510000,
                tipo_mime: MIME.PDF,
                fecha_creacion: subDays(hoy, 15),
              },
            ],
            observaciones: [
              {
                numero_secuencia: 1,
                descripcion:
                  'Incluir folios de incapacidad médica en el anexo B.',
                estado_solvencia: 'NO_SOLVENTADA',
                version_origen: 1,
                version_solventada: null,
              },
            ],
          },
          {
            version: 2,
            estado_dictamen: EstadoDictamen.APROBADA,
            comentarios_entrega:
              'Se integran los folios de incapacidad médica en el anexo B.',
            comentario_dictamen: 'Recomendación solventada satisfactoriamente.',
            autorizada_con_pendientes: false,
            fecha_envio: subDays(hoy, 8),
            fecha_dictamen: subDays(hoy, 5),
            evidencias: [
              {
                nombre_original: 'biometrico_final_v2.pdf',
                peso_bytes: 1980300,
                tipo_mime: MIME.PDF,
                fecha_creacion: subDays(hoy, 8),
              },
            ],
            observaciones: [
              {
                numero_secuencia: 1,
                descripcion:
                  'Folios de incapacidad médica integrados en el anexo B.',
                estado_solvencia: 'SOLVENTADA',
                version_origen: 1,
                version_solventada: 2,
              },
            ],
          },
        ],
      },
    ],
  });

  // Act 006..008 CUCEI 2026: Abundancia para paginación, filtros y gráficas
  await crearActividadConSubactividades(ctxCucei2026, {
    folio: '006',
    titulo: 'Fiscalización de Ingresos Autogenerados y Cuotas de Recuperación',
    justificacion: 'Comprobar la recaudación y depósito oportuno de cuotas.',
    objetivo_general: 'Asegurar el registro íntegro de ingresos propios.',
    objetivos_part:
      '- Conciliación de recibos.\n- Revisión de depósitos bancarios.',
    meta_proyecto: 'Cubrir el 100% de ventanillas de cobro.',
    indicadores: 'Porcentaje de ingresos conciliados.',
    es_rezago: false,
    auditores_ids: [audCucei2],
    sub_actividades: [
      {
        numero_orden: '6.1',
        descripcion_tarea:
          'Conciliación mensual de recibos oficiales y pólizas de ingreso',
        estado_operativo: EstadoSubActividad.EN_REVISION,
        tipo: TipoActividad.REVISION,
        fecha_inicio: subDays(hoy, 24),
        fecha_termino: subDays(hoy, 4), // CRITICO
        entregas: [
          {
            version: 1,
            estado_dictamen: EstadoDictamen.EN_REVISION,
            comentarios_entrega: 'Entrega de pólizas de ingreso del trimestre.',
            comentario_dictamen: null,
            fecha_envio: subDays(hoy, 2),
            fecha_dictamen: null,
            evidencias: [
              {
                nombre_original: 'conciliacion_ingresos_v1.pdf',
                peso_bytes: 2150000,
                tipo_mime: MIME.PDF,
                fecha_creacion: subDays(hoy, 2),
              },
            ],
            observaciones: [],
          },
        ],
      },
      {
        numero_orden: '6.2',
        descripcion_tarea:
          'Arqueo de folios cancelados en sistemas de recaudación',
        estado_operativo: EstadoSubActividad.SOLICITADO,
        tipo: TipoActividad.AUDITORIA,
        fecha_inicio: subDays(hoy, 3),
        fecha_termino: addDays(hoy, 16), // A_TIEMPO
      },
    ],
  });

  await crearActividadConSubactividades(ctxCucei2026, {
    folio: '007',
    titulo: 'Revisión del Fondo de Apoyo a Proyectos de Investigación',
    justificacion:
      'Verificar el ejercicio presupuestal de proyectos con financiamiento externo.',
    objetivo_general:
      'Comprobar la aplicación conforme a convenios de investigación.',
    objetivos_part:
      '- Revisión de comprobantes.\n- Validación de entregables técnicos.',
    meta_proyecto: 'Auditar 15 proyectos vigentes.',
    indicadores: 'Porcentaje de comprobaciones aprobadas.',
    es_rezago: false,
    auditores_ids: [audCucei1],
    sub_actividades: [
      {
        numero_orden: '7.1',
        descripcion_tarea:
          'Validación documental de gastos de operación e insumos de laboratorio',
        estado_operativo: EstadoSubActividad.CONCLUIDA,
        tipo: TipoActividad.AUDITORIA,
        fecha_inicio: subDays(hoy, 40),
        fecha_termino: subDays(hoy, 10), // CRITICO (en fecha límite pero concluida)
        entregas: [
          {
            version: 1,
            estado_dictamen: EstadoDictamen.APROBADA,
            comentarios_entrega:
              'Expediente completo de comprobación de gastos.',
            comentario_dictamen: 'Aprobado sin observaciones.',
            autorizada_con_pendientes: false,
            fecha_envio: subDays(hoy, 14),
            fecha_dictamen: subDays(hoy, 11),
            evidencias: [
              {
                nombre_original: 'cierre_proyectos_7_1.pdf',
                peso_bytes: 1980000,
                tipo_mime: MIME.PDF,
                fecha_creacion: subDays(hoy, 14),
              },
            ],
            observaciones: [],
          },
        ],
      },
      {
        numero_orden: '7.2',
        descripcion_tarea:
          'Revisión de informes financieros finales ante instancias externas',
        estado_operativo: EstadoSubActividad.CONCLUIDA,
        tipo: TipoActividad.REVISION,
        fecha_inicio: subDays(hoy, 30),
        fecha_termino: subDays(hoy, 5),
        entregas: [
          {
            version: 1,
            estado_dictamen: EstadoDictamen.APROBADA,
            comentarios_entrega: 'Informes financieros finales validados.',
            comentario_dictamen:
              'Documentación completa y conforme a convenio.',
            autorizada_con_pendientes: false,
            fecha_envio: subDays(hoy, 9),
            fecha_dictamen: subDays(hoy, 6),
            evidencias: [
              {
                nombre_original: 'informe_financiero_7_2.pptx',
                peso_bytes: 3120000,
                tipo_mime: MIME.PPTX,
                fecha_creacion: subDays(hoy, 9),
              },
            ],
            observaciones: [],
          },
        ],
      },
    ],
  });

  await crearActividadConSubactividades(ctxCucei2026, {
    folio: '008',
    titulo: 'Seguimiento a Recomendaciones de la Auditoría Superior (ASF)',
    justificacion:
      'Dar puntual atención a las cédulas de seguimiento de auditorías externas.',
    objetivo_general:
      'Asegurar la integración oportuna de evidencia justificativa.',
    objetivos_part:
      '- Compulsa de oficios.\n- Integración de anexos probatorios.',
    meta_proyecto: 'Atender el 100% de requerimientos vigentes.',
    indicadores: 'Porcentaje de recomendaciones atendidas en plazo.',
    es_rezago: false,
    auditores_ids: [audCucei1, audCucei2],
    sub_actividades: [
      {
        numero_orden: '8.1',
        descripcion_tarea:
          'Integración de cédulas probatorias de solventación ASF',
        estado_operativo: EstadoSubActividad.DEVUELTA,
        tipo: TipoActividad.AUDITORIA,
        fecha_inicio: subDays(hoy, 22),
        fecha_termino: subDays(hoy, 1), // CRITICO
        entregas: [
          {
            version: 1,
            estado_dictamen: EstadoDictamen.DEVUELTA_CON_OBSERVACIONES,
            comentarios_entrega:
              'Se remiten cédulas probatorias de seguimiento.',
            comentario_dictamen:
              'Complementar oficios de respuesta y anexos firmados.',
            fecha_envio: subDays(hoy, 5),
            fecha_dictamen: subDays(hoy, 2),
            evidencias: [
              {
                nombre_original: 'cedulas_asf_v1.zip',
                peso_bytes: 5420000,
                tipo_mime: MIME.ZIP,
                fecha_creacion: subDays(hoy, 5),
              },
            ],
            observaciones: [
              {
                numero_secuencia: 1,
                descripcion:
                  'Falta acuse de recibido oficial en el oficio DG-102.',
                estado_solvencia: 'NO_SOLVENTADA',
                version_origen: 1,
                version_solventada: null,
              },
              {
                numero_secuencia: 2,
                descripcion:
                  'El resumen ejecutivo no coincide con el monto del anexo 3.',
                estado_solvencia: 'PARCIALMENTE_SOLVENTADA',
                version_origen: 1,
                version_solventada: null,
              },
              {
                numero_secuencia: 3,
                descripcion:
                  'Incluir firma del enlace administrativo en la carátula.',
                estado_solvencia: 'NO_SOLVENTADA',
                version_origen: 1,
                version_solventada: null,
              },
            ],
          },
        ],
      },
      {
        numero_orden: '8.2',
        descripcion_tarea:
          'Elaboración de matriz de cumplimiento y control interno',
        estado_operativo: EstadoSubActividad.EN_PROGRESO,
        tipo: TipoActividad.REVISION,
        fecha_inicio: subDays(hoy, 8),
        fecha_termino: addDays(hoy, 14), // A_TIEMPO
      },
    ],
  });

  // CUCEI 2025 (Rezago histórico)
  const ctxCucei2025: PoaContextoSeed = {
    poaId: poaCuceiAnterior.id,
    poaEstado: EstadoPoa.AUTORIZADO,
    anioFiscal: anioAnterior,
    centroClave: 'CUCEI',
    jefaUsuarioId: SEED_IDS.usuarios.jefa1,
    enviadoPorUsuarioId: SEED_IDS.usuarios.contralorCucei,
  };

  await crearActividadConSubactividades(ctxCucei2025, {
    folio: '001',
    titulo:
      'Abatir el Rezago en Solventación de Observaciones de Adquisiciones',
    justificacion: `Atender las observaciones pendientes de la cuenta pública ${anioAnterior}.`,
    objetivo_general:
      'Cerrar el pliego de observaciones históricas de compras menores.',
    objetivos_part:
      '- Revisión de pólizas de fianza.\n- Solventación de expedientes.',
    meta_proyecto: 'Solventación total de observaciones históricas.',
    indicadores: 'Porcentaje de solventación de rezago.',
    es_rezago: true,
    auditores_ids: [audCucei1],
    sub_actividades: [
      {
        numero_orden: '1.1',
        descripcion_tarea:
          'Integración del expediente de compra consolidada de papelería',
        estado_operativo: EstadoSubActividad.CONCLUIDA,
        tipo: TipoActividad.REVISION,
        fecha_inicio: fechaAnioAnterior(anioAnterior, 2, 1),
        fecha_termino: fechaAnioAnterior(anioAnterior, 5, 15),
        entregas: [
          {
            version: 1,
            estado_dictamen: EstadoDictamen.APROBADA,
            comentarios_entrega: 'Expediente consolidado completo.',
            comentario_dictamen: 'Aprobado sin salvedades.',
            autorizada_con_pendientes: false,
            fecha_envio: fechaAnioAnterior(anioAnterior, 5, 10),
            fecha_dictamen: fechaAnioAnterior(anioAnterior, 5, 14),
            evidencias: [
              {
                nombre_original: 'expediente_papeleria_rezago.pdf',
                peso_bytes: 1750000,
                tipo_mime: MIME.PDF,
                fecha_creacion: fechaAnioAnterior(anioAnterior, 5, 10),
              },
            ],
            observaciones: [],
          },
        ],
      },
      {
        numero_orden: '1.2',
        descripcion_tarea:
          'Solventación de observaciones sobre pólizas de garantías de proveedores',
        estado_operativo: EstadoSubActividad.DEVUELTA,
        tipo: TipoActividad.AUDITORIA,
        fecha_inicio: fechaAnioAnterior(anioAnterior, 6, 1),
        fecha_termino: fechaAnioAnterior(anioAnterior, 9, 20),
        entregas: [
          {
            version: 1,
            estado_dictamen: EstadoDictamen.DEVUELTA_CON_OBSERVACIONES,
            comentarios_entrega:
              'Entrega de expedientes de fianza de cumplimiento.',
            comentario_dictamen:
              'La póliza venció antes de la entrega formal de los bienes.',
            fecha_envio: fechaAnioAnterior(anioAnterior, 9, 5),
            fecha_dictamen: fechaAnioAnterior(anioAnterior, 9, 15),
            evidencias: [
              {
                nombre_original: 'fianzas_proveedores_v1.pdf',
                peso_bytes: 1420000,
                tipo_mime: MIME.PDF,
                fecha_creacion: fechaAnioAnterior(anioAnterior, 9, 5),
              },
            ],
            observaciones: [
              {
                numero_secuencia: 1,
                descripcion:
                  'La póliza de fianza del proveedor de cómputo venció antes de la entrega formal.',
                estado_solvencia: 'NO_SOLVENTADA',
                version_origen: 1,
                version_solventada: null,
              },
            ],
          },
        ],
      },
      {
        id: SEED_IDS.subactividades.cuceiRezagoEnRevisionV2,
        numero_orden: '1.3',
        descripcion_tarea:
          'Dictamen de cierre de rezago en mantenimiento de subestación eléctrica',
        estado_operativo: EstadoSubActividad.EN_REVISION,
        tipo: TipoActividad.AUDITORIA,
        fecha_inicio: fechaAnioAnterior(anioAnterior, 7, 1),
        fecha_termino: fechaAnioAnterior(anioAnterior, 10, 30),
        entregas: [
          {
            id: SEED_IDS.entregas.cuceiRezagoV1,
            version: 1,
            estado_dictamen: EstadoDictamen.DEVUELTA_CON_OBSERVACIONES,
            comentarios_entrega: 'Bitácoras de mantenimiento preventivo.',
            comentario_dictamen:
              'Falta dictamen técnico firmado por el perito eléctrico.',
            fecha_envio: fechaAnioAnterior(anioAnterior, 10, 10),
            fecha_dictamen: fechaAnioAnterior(anioAnterior, 10, 15),
            evidencias: [
              {
                nombre_original: 'bitacora_subestacion_v1.pdf',
                peso_bytes: 1850000,
                tipo_mime: MIME.PDF,
                fecha_creacion: fechaAnioAnterior(anioAnterior, 10, 10),
              },
            ],
            observaciones: [
              {
                numero_secuencia: 1,
                descripcion:
                  'Falta dictamen técnico firmado por el perito eléctrico.',
                estado_solvencia: 'NO_SOLVENTADA',
                version_origen: 1,
                version_solventada: null,
              },
            ],
          },
          {
            id: SEED_IDS.entregas.cuceiRezagoV2,
            version: 2,
            estado_dictamen: EstadoDictamen.EN_REVISION,
            comentarios_entrega:
              'Se remite dictamen técnico del perito eléctrico para concluir rezago.',
            comentario_dictamen: null,
            fecha_envio: subDays(hoy, 1),
            fecha_dictamen: null,
            evidencias: [
              {
                nombre_original: 'dictamen_perito_subestacion_v2.pdf',
                peso_bytes: 2340000,
                tipo_mime: MIME.PDF,
                fecha_creacion: subDays(hoy, 1),
              },
            ],
            observaciones: [],
          },
        ],
      },
    ],
  });

  // CUVALLES 2026 (EN_REVISION - solo SIN_EMPEZAR)
  const ctxCuvalles2026: PoaContextoSeed = {
    poaId: poaCuvallesActual.id,
    poaEstado: EstadoPoa.EN_REVISION,
    anioFiscal: anioActual,
    centroClave: 'CUVALLES',
    jefaUsuarioId: SEED_IDS.usuarios.jefa1,
  };

  await crearActividadConSubactividades(ctxCuvalles2026, {
    folio: '001',
    titulo: 'Auditoría a los Procesos de Titulación y Aranceles en CUVALLES',
    justificacion:
      'Verificar el ingreso transparente de pagos por trámites escolares.',
    objetivo_general: 'Asegurar el control interno sobre aranceles recaudados.',
    objetivos_part:
      '- Revisión de fichas de depósito.\n- Conciliación con control escolar.',
    meta_proyecto: 'Revisión del ejercicio anual.',
    indicadores: 'Porcentaje de expedientes auditados.',
    es_rezago: false,
    auditores_ids: [audCuvalles],
    sub_actividades: [
      {
        numero_orden: '1.1',
        descripcion_tarea:
          'Recolección y foliación de recibos de pago de aranceles',
        estado_operativo: EstadoSubActividad.SIN_EMPEZAR,
        tipo: TipoActividad.REVISION,
        fecha_inicio: clampFechaEnAnioFiscal(addDays(hoy, 1), anioActual),
        fecha_termino: clampFechaEnAnioFiscal(addDays(hoy, 10), anioActual),
      },
      {
        numero_orden: '1.2',
        descripcion_tarea:
          'Cruce del padrón de titulados contra depósitos en cuenta bancaria',
        estado_operativo: EstadoSubActividad.SIN_EMPEZAR,
        tipo: TipoActividad.AUDITORIA,
        fecha_inicio: clampFechaEnAnioFiscal(addDays(hoy, 5), anioActual),
        fecha_termino: clampFechaEnAnioFiscal(addDays(hoy, 15), anioActual),
      },
    ],
  });

  await crearActividadConSubactividades(ctxCuvalles2026, {
    folio: '002',
    titulo: 'Supervisión del Equipamiento de Aulas Híbridas y Redes',
    justificacion:
      'Constatar la instalación de tecnología para clases híbridas.',
    objetivo_general: 'Verificar el inventario y conectividad en campus.',
    objetivos_part: '- Pruebas de conmutadores.\n- Verificación de resguardos.',
    meta_proyecto: 'Cobertura del 100% de aulas proyectadas.',
    indicadores: 'Porcentaje de aulas equipadas conforme a contrato.',
    es_rezago: false,
    auditores_ids: [audCuvalles],
    sub_actividades: [
      {
        numero_orden: '2.1',
        descripcion_tarea:
          'Inspección física y pruebas de conexión de conmutadores y switches',
        estado_operativo: EstadoSubActividad.SIN_EMPEZAR,
        tipo: TipoActividad.AUDITORIA,
        fecha_inicio: clampFechaEnAnioFiscal(addDays(hoy, 3), anioActual),
        fecha_termino: clampFechaEnAnioFiscal(addDays(hoy, 14), anioActual),
      },
    ],
  });

  // CUCS 2026 (DEVUELTA - solo SIN_EMPEZAR)
  const ctxCucs2026: PoaContextoSeed = {
    poaId: poaCucsActual.id,
    poaEstado: EstadoPoa.DEVUELTA,
    anioFiscal: anioActual,
    centroClave: 'CUCS',
    jefaUsuarioId: SEED_IDS.usuarios.jefa2,
    enviadoPorUsuarioId: SEED_IDS.usuarios.contralorCucs,
  };

  await crearActividadConSubactividades(ctxCucs2026, {
    folio: '001',
    titulo:
      'Auditoría al Control de Insumos y Medicamentos en Laboratorios Clínicos',
    justificacion:
      'Evitar caducidad de biológicos y vigilar custodia de material.',
    objetivo_general: 'Implementar controles PEPS en almacenes clínicos.',
    objetivos_part:
      '- Toma de inventario.\n- Revisión de bitácoras de temperatura.',
    meta_proyecto: 'Auditar 4 almacenes clínicos del campus.',
    indicadores: 'Merma reportada vs inventario inicial.',
    es_rezago: false,
    auditores_ids: [audCucs],
    sub_actividades: [
      {
        numero_orden: '1.1',
        descripcion_tarea:
          'Toma de inventario físico en el almacén de reactivos y medicamentos',
        estado_operativo: EstadoSubActividad.SIN_EMPEZAR,
        tipo: TipoActividad.AUDITORIA,
        fecha_inicio: clampFechaEnAnioFiscal(addDays(hoy, 2), anioActual),
        fecha_termino: clampFechaEnAnioFiscal(addDays(hoy, 12), anioActual),
      },
      {
        numero_orden: '1.2',
        descripcion_tarea:
          'Revisión de bitácoras de temperatura y fechas de caducidad',
        estado_operativo: EstadoSubActividad.SIN_EMPEZAR,
        tipo: TipoActividad.REVISION,
        fecha_inicio: clampFechaEnAnioFiscal(addDays(hoy, 6), anioActual),
        fecha_termino: clampFechaEnAnioFiscal(addDays(hoy, 16), anioActual),
      },
    ],
  });

  // -------------------------------------------------------------------------
  // 7. ACTIVIDADES Y SUBACTIVIDADES — JURISDICCIÓN JEFA_2 (CUCEA, CUCSH, CUTONALA)
  // -------------------------------------------------------------------------
  console.log(
    '🛡️ Sembrando jurisdicción aislada JEFA_2 (CUCEA, CUCSH, CUTONALA)...',
  );
  const ctxCucea2026: PoaContextoSeed = {
    poaId: poaCuceaActual.id,
    poaEstado: EstadoPoa.AUTORIZADO,
    anioFiscal: anioActual,
    centroClave: 'CUCEA',
    jefaUsuarioId: SEED_IDS.usuarios.jefa1,
    enviadoPorUsuarioId: SEED_IDS.usuarios.contralorCucea,
  };

  // CUCEA Act 001: EN_REVISION V2 (para dictaminar como JEFA_2 y 403 como JEFA_1) + CONCLUIDA limpia
  await crearActividadConSubactividades(ctxCucea2026, {
    folio: '001',
    titulo:
      'Auditoría al Presupuesto de Posgrados y Educación Continua (CUCEA)',
    justificacion:
      'Validar la correcta aplicación de ingresos por colegiaturas de posgrado.',
    objetivo_general:
      'Asegurar el apego normativo en honorarios docentes y becas.',
    objetivos_part:
      '- Revisión de convenios.\n- Conciliación de nómina de posgrado.',
    meta_proyecto: 'Auditar el 100% de programas de posgrado vigentes.',
    indicadores: 'Porcentaje de expedientes financieros conciliados.',
    es_rezago: false,
    auditores_ids: [audCucea1],
    sub_actividades: [
      {
        id: SEED_IDS.subactividades.jefa2CuceaEnRevisionV2,
        numero_orden: '1.1',
        descripcion_tarea:
          'Validación de nómina extraordinaria y contratos de profesores invitados',
        estado_operativo: EstadoSubActividad.EN_REVISION,
        tipo: TipoActividad.AUDITORIA,
        fecha_inicio: subDays(hoy, 24),
        fecha_termino: addDays(hoy, 2), // PRECAUCION
        entregas: [
          {
            id: SEED_IDS.entregas.jefa2CuceaV1,
            version: 1,
            estado_dictamen: EstadoDictamen.DEVUELTA_CON_OBSERVACIONES,
            comentarios_entrega:
              'Primera entrega de contratos y pólizas de posgrado.',
            comentario_dictamen:
              'Se requieren firmas completas en los anexos de honorarios y cédula resumen.',
            fecha_envio: subDays(hoy, 11),
            fecha_dictamen: subDays(hoy, 7),
            evidencias: [
              {
                nombre_original: 'contratos_posgrado_cucea_v1.pdf',
                peso_bytes: 2100500,
                tipo_mime: MIME.PDF,
                fecha_creacion: subDays(hoy, 11),
              },
            ],
            observaciones: [
              {
                numero_secuencia: 1,
                descripcion:
                  'Faltan firmas de autorización en 4 contratos de profesores invitados.',
                estado_solvencia: 'NO_SOLVENTADA',
                version_origen: 1,
                version_solventada: null,
              },
              {
                numero_secuencia: 2,
                descripcion:
                  'La cédula de retenciones de ISR presenta diferencias de redondeo.',
                estado_solvencia: 'PARCIALMENTE_SOLVENTADA',
                version_origen: 1,
                version_solventada: null,
              },
            ],
          },
          {
            id: SEED_IDS.entregas.jefa2CuceaV2,
            version: 2,
            estado_dictamen: EstadoDictamen.EN_REVISION,
            comentarios_entrega:
              'Se adjuntan contratos firmados y cédula corregida de retenciones ISR.',
            comentario_dictamen: null,
            fecha_envio: subDays(hoy, 1),
            fecha_dictamen: null,
            evidencias: [
              {
                nombre_original: 'contratos_posgrado_cucea_v2.pdf',
                peso_bytes: 2450100,
                tipo_mime: MIME.PDF,
                fecha_creacion: subDays(hoy, 1),
              },
              {
                nombre_original: 'cedula_isr_posgrado_v2.xlsx',
                peso_bytes: 780200,
                tipo_mime: MIME.XLSX,
                fecha_creacion: subDays(hoy, 1),
              },
            ],
            observaciones: [],
          },
        ],
      },
      {
        numero_orden: '1.2',
        descripcion_tarea:
          'Revisión de becas y exenciones de pago en programas ejecutivos',
        estado_operativo: EstadoSubActividad.CONCLUIDA,
        tipo: TipoActividad.REVISION,
        fecha_inicio: subDays(hoy, 26),
        fecha_termino: addDays(hoy, 15), // A_TIEMPO
        entregas: [
          {
            version: 1,
            estado_dictamen: EstadoDictamen.APROBADA,
            comentarios_entrega:
              'Padrón de becas validado contra actas de comité.',
            comentario_dictamen: 'Aprobado sin observaciones.',
            autorizada_con_pendientes: false,
            fecha_envio: subDays(hoy, 9),
            fecha_dictamen: subDays(hoy, 6),
            evidencias: [
              {
                nombre_original: 'padron_becas_cucea_v1.pdf',
                peso_bytes: 1620000,
                tipo_mime: MIME.PDF,
                fecha_creacion: subDays(hoy, 9),
              },
            ],
            observaciones: [],
          },
        ],
      },
    ],
  });

  // CUCEA Act 002: REVISION EN_REVISION V1 + DEVUELTA CRITICO + EN_PROGRESO
  await crearActividadConSubactividades(ctxCucea2026, {
    folio: '002',
    titulo:
      'Revisión de Servicios Generales y Mantenimiento de Auditorios (CUCEA)',
    justificacion:
      'Evaluar la eficiencia en contratos de mantenimiento preventivo.',
    objetivo_general:
      'Verificar cumplimiento de bitácoras y garantías de servicio.',
    objetivos_part:
      '- Inspección de bitácoras.\n- Validación de pólizas de servicio.',
    meta_proyecto: 'Revisar el 100% de contratos de mantenimiento.',
    indicadores: 'Porcentaje de servicios verificados en tiempo.',
    es_rezago: false,
    auditores_ids: [audCucea2],
    sub_actividades: [
      {
        numero_orden: '2.1',
        descripcion_tarea:
          'Revisión de bitácoras de mantenimiento en equipos de aire acondicionado',
        estado_operativo: EstadoSubActividad.EN_REVISION,
        tipo: TipoActividad.REVISION,
        fecha_inicio: subDays(hoy, 20),
        fecha_termino: subDays(hoy, 3), // CRITICO
        entregas: [
          {
            version: 1,
            estado_dictamen: EstadoDictamen.EN_REVISION,
            comentarios_entrega: 'Bitácoras mensuales del primer trimestre.',
            comentario_dictamen: null,
            fecha_envio: subDays(hoy, 2),
            fecha_dictamen: null,
            evidencias: [
              {
                nombre_original: 'bitacoras_mantenimiento_cucea.pdf',
                peso_bytes: 1940000,
                tipo_mime: MIME.PDF,
                fecha_creacion: subDays(hoy, 2),
              },
            ],
            observaciones: [],
          },
        ],
      },
      {
        numero_orden: '2.2',
        descripcion_tarea:
          'Auditoría a pagos por servicios de vigilancia y limpieza externa',
        estado_operativo: EstadoSubActividad.DEVUELTA,
        tipo: TipoActividad.AUDITORIA,
        fecha_inicio: subDays(hoy, 28),
        fecha_termino: subDays(hoy, 6), // CRITICO
        entregas: [
          {
            version: 1,
            estado_dictamen: EstadoDictamen.DEVUELTA_CON_OBSERVACIONES,
            comentarios_entrega:
              'Listas de asistencia de personal externo y facturas.',
            comentario_dictamen:
              'Discrepancia en turnos facturados vs listas de acceso.',
            fecha_envio: subDays(hoy, 10),
            fecha_dictamen: subDays(hoy, 7),
            evidencias: [
              {
                nombre_original: 'listas_vigilancia_cucea.xlsx',
                peso_bytes: 1120000,
                tipo_mime: MIME.XLSX,
                fecha_creacion: subDays(hoy, 10),
              },
            ],
            observaciones: [
              {
                numero_secuencia: 1,
                descripcion:
                  'Faltan 12 listas de fatiga firmadas del turno nocturno.',
                estado_solvencia: 'NO_SOLVENTADA',
                version_origen: 1,
                version_solventada: null,
              },
              {
                numero_secuencia: 2,
                descripcion:
                  'Aplicar nota de crédito por inasistencias no cubiertas.',
                estado_solvencia: 'PARCIALMENTE_SOLVENTADA',
                version_origen: 1,
                version_solventada: null,
              },
            ],
          },
        ],
      },
      {
        numero_orden: '2.3',
        descripcion_tarea:
          'Verificación de pólizas de seguro patrimonial de edificios',
        estado_operativo: EstadoSubActividad.EN_PROGRESO,
        tipo: TipoActividad.REVISION,
        fecha_inicio: subDays(hoy, 5),
        fecha_termino: addDays(hoy, 12), // A_TIEMPO
        evidencias_buzon: [
          {
            nombre_original: 'caratula_polizas_cucea_borrador.pdf',
            peso_bytes: 1450000,
            tipo_mime: MIME.PDF,
            estado: 'BORRADOR',
            fecha_creacion: subDays(hoy, 1),
          },
        ],
      },
    ],
  });

  // CUCEA Act 003: CONCLUIDA con salvedades por JEFA_2 + SOLICITADO
  await crearActividadConSubactividades(ctxCucea2026, {
    folio: '003',
    titulo: 'Auditoría al Inventario de Cómputo y Licenciamiento (CUCEA)',
    justificacion:
      'Comprobar vigencia de licencias de software y resguardos de cómputo.',
    objetivo_general: 'Asegurar el uso legal de licenciamiento institucional.',
    objetivos_part:
      '- Inventario de licencias.\n- Verificación de equipos asignados.',
    meta_proyecto: 'Cubrir el 100% de laboratorios de cómputo.',
    indicadores: 'Porcentaje de licencias vigentes.',
    es_rezago: false,
    auditores_ids: [audCucea1, audCucea2],
    sub_actividades: [
      {
        id: SEED_IDS.subactividades.jefa2CuceaConcluidaSalvedades,
        numero_orden: '3.1',
        descripcion_tarea:
          'Cotejo de licencias académicas y certificados de autenticidad',
        estado_operativo: EstadoSubActividad.CONCLUIDA,
        tipo: TipoActividad.AUDITORIA,
        fecha_inicio: subDays(hoy, 30),
        fecha_termino: addDays(hoy, 10), // A_TIEMPO
        entregas: [
          {
            id: SEED_IDS.entregas.jefa2SalvedadesV1,
            version: 1,
            estado_dictamen: EstadoDictamen.DEVUELTA_CON_OBSERVACIONES,
            comentarios_entrega: 'Relación de licencias académicas instaladas.',
            comentario_dictamen:
              'Falta constancia de renovación del paquete estadístico.',
            fecha_envio: subDays(hoy, 15),
            fecha_dictamen: subDays(hoy, 12),
            evidencias: [
              {
                nombre_original: 'licencias_cucea_v1.pdf',
                peso_bytes: 1780000,
                tipo_mime: MIME.PDF,
                fecha_creacion: subDays(hoy, 15),
              },
            ],
            observaciones: [
              {
                numero_secuencia: 1,
                descripcion:
                  'Adjuntar factura de renovación de licencias de laboratorio A.',
                estado_solvencia: 'NO_SOLVENTADA',
                version_origen: 1,
                version_solventada: null,
              },
              {
                numero_secuencia: 2,
                descripcion:
                  'Actualizar resguardo de 5 licencias asignadas a coordinación.',
                estado_solvencia: 'NO_SOLVENTADA',
                version_origen: 1,
                version_solventada: null,
              },
            ],
          },
          {
            id: SEED_IDS.entregas.jefa2SalvedadesV2,
            version: 2,
            estado_dictamen: EstadoDictamen.APROBADA,
            comentarios_entrega:
              'Se anexa factura de renovación y trámite de resguardos.',
            comentario_dictamen:
              'Se autoriza el cierre con salvedades por cierre administrativo; los resguardos finales quedan en trámite ante Patrimonio.',
            autorizada_con_pendientes: true,
            fecha_envio: subDays(hoy, 4),
            fecha_dictamen: subDays(hoy, 2),
            evidencias: [
              {
                nombre_original: 'licencias_cucea_v2.pdf',
                peso_bytes: 2120000,
                tipo_mime: MIME.PDF,
                fecha_creacion: subDays(hoy, 4),
              },
            ],
            observaciones: [
              {
                numero_secuencia: 1,
                descripcion:
                  'Factura de renovación de licencias de laboratorio A adjunta.',
                estado_solvencia: 'SOLVENTADA',
                version_origen: 1,
                version_solventada: 2,
              },
              {
                numero_secuencia: 2,
                descripcion:
                  'Resguardos de 5 licencias en trámite formal ante Patrimonio.',
                estado_solvencia: 'PARCIALMENTE_SOLVENTADA',
                version_origen: 1,
                version_solventada: null,
              },
            ],
          },
        ],
      },
      {
        numero_orden: '3.2',
        descripcion_tarea:
          'Verificación física de equipos portátiles en préstamo académico',
        estado_operativo: EstadoSubActividad.SOLICITADO,
        tipo: TipoActividad.AUDITORIA,
        fecha_inicio: subDays(hoy, 4),
        fecha_termino: addDays(hoy, 4), // PRECAUCION
      },
    ],
  });

  // CUCEA Act 004: DEVUELTA PRECAUCION + SIN_EMPEZAR A_TIEMPO
  await crearActividadConSubactividades(ctxCucea2026, {
    folio: '004',
    titulo: 'Revisión de Fondo de Apoyo a Movilidad Estudiantil (CUCEA)',
    justificacion:
      'Comprobar el otorgamiento transparente de apoyos de movilidad.',
    objetivo_general: 'Validar expedientes de becarios internacionales.',
    objetivos_part:
      '- Cotejo de comprobantes de vuelo.\n- Informes de estancia.',
    meta_proyecto: 'Revisar el 100% de apoyos otorgados.',
    indicadores: 'Porcentaje de expedientes comprobados.',
    es_rezago: false,
    auditores_ids: [audCucea1],
    sub_actividades: [
      {
        numero_orden: '4.1',
        descripcion_tarea:
          'Revisión de comprobantes de pasajes y cartas de aceptación',
        estado_operativo: EstadoSubActividad.DEVUELTA,
        tipo: TipoActividad.REVISION,
        fecha_inicio: subDays(hoy, 14),
        fecha_termino: addDays(hoy, 3), // PRECAUCION
        entregas: [
          {
            version: 1,
            estado_dictamen: EstadoDictamen.DEVUELTA_CON_OBSERVACIONES,
            comentarios_entrega: 'Expedientes de movilidad ciclo actual.',
            comentario_dictamen:
              'Anexar pases de abordar faltantes de 2 beneficiarios.',
            fecha_envio: subDays(hoy, 5),
            fecha_dictamen: subDays(hoy, 3),
            evidencias: [
              {
                nombre_original: 'movilidad_cucea_v1.pdf',
                peso_bytes: 1890000,
                tipo_mime: MIME.PDF,
                fecha_creacion: subDays(hoy, 5),
              },
            ],
            observaciones: [
              {
                numero_secuencia: 1,
                descripcion:
                  'Faltan pases de abordar de regreso en 2 expedientes.',
                estado_solvencia: 'PARCIALMENTE_SOLVENTADA',
                version_origen: 1,
                version_solventada: null,
              },
            ],
          },
        ],
      },
      {
        numero_orden: '4.2',
        descripcion_tarea:
          'Conciliación de reintegros por cancelación de estancias',
        estado_operativo: EstadoSubActividad.SIN_EMPEZAR,
        tipo: TipoActividad.AUDITORIA,
        fecha_inicio: addDays(hoy, 2),
        fecha_termino: addDays(hoy, 16), // A_TIEMPO
      },
    ],
  });

  // CUCEA 2025 (Rezago JEFA_2)
  const ctxCucea2025: PoaContextoSeed = {
    poaId: poaCuceaAnterior.id,
    poaEstado: EstadoPoa.AUTORIZADO,
    anioFiscal: anioAnterior,
    centroClave: 'CUCEA',
    jefaUsuarioId: SEED_IDS.usuarios.jefa1,
    enviadoPorUsuarioId: SEED_IDS.usuarios.contralorCucea,
  };

  await crearActividadConSubactividades(ctxCucea2025, {
    folio: '001',
    titulo:
      'Regularización de Observaciones Históricas de Caja y Bancos (CUCEA)',
    justificacion: `Atender partidas en conciliación pendientes del ejercicio ${anioAnterior}.`,
    objetivo_general:
      'Depurar cheques en tránsito y depósitos no identificados.',
    objetivos_part: '- Conciliación bancaria.\n- Oficios aclaratorios.',
    meta_proyecto: 'Depurar el 100% de partidas antiguas.',
    indicadores: 'Porcentaje de partidas conciliadas.',
    es_rezago: true,
    auditores_ids: [audCucea2],
    sub_actividades: [
      {
        numero_orden: '1.1',
        descripcion_tarea:
          'Cancelación contable de cheques caducos del ejercicio anterior',
        estado_operativo: EstadoSubActividad.CONCLUIDA,
        tipo: TipoActividad.REVISION,
        fecha_inicio: fechaAnioAnterior(anioAnterior, 3, 1),
        fecha_termino: fechaAnioAnterior(anioAnterior, 6, 30),
        entregas: [
          {
            version: 1,
            estado_dictamen: EstadoDictamen.APROBADA,
            comentarios_entrega: 'Pólizas de cancelación contable completas.',
            comentario_dictamen: 'Aprobado sin salvedades.',
            autorizada_con_pendientes: false,
            fecha_envio: fechaAnioAnterior(anioAnterior, 6, 20),
            fecha_dictamen: fechaAnioAnterior(anioAnterior, 6, 25),
            evidencias: [
              {
                nombre_original: 'cheques_caducos_cucea.pdf',
                peso_bytes: 1320000,
                tipo_mime: MIME.PDF,
                fecha_creacion: fechaAnioAnterior(anioAnterior, 6, 20),
              },
            ],
            observaciones: [],
          },
        ],
      },
      {
        numero_orden: '1.2',
        descripcion_tarea:
          'Aclaración de depósitos referenciados sin identificar en cuenta general',
        estado_operativo: EstadoSubActividad.DEVUELTA,
        tipo: TipoActividad.AUDITORIA,
        fecha_inicio: fechaAnioAnterior(anioAnterior, 7, 1),
        fecha_termino: fechaAnioAnterior(anioAnterior, 10, 15),
        entregas: [
          {
            version: 1,
            estado_dictamen: EstadoDictamen.DEVUELTA_CON_OBSERVACIONES,
            comentarios_entrega:
              'Relación de depósitos pendientes de identificar.',
            comentario_dictamen:
              'Anexar estados de cuenta certificados por Tesorería.',
            fecha_envio: fechaAnioAnterior(anioAnterior, 10, 1),
            fecha_dictamen: fechaAnioAnterior(anioAnterior, 10, 8),
            evidencias: [
              {
                nombre_original: 'depositos_sin_identificar.xlsx',
                peso_bytes: 890000,
                tipo_mime: MIME.XLSX,
                fecha_creacion: fechaAnioAnterior(anioAnterior, 10, 1),
              },
            ],
            observaciones: [
              {
                numero_secuencia: 1,
                descripcion:
                  'Falta validación certificada de Tesorería sobre 3 depósitos.',
                estado_solvencia: 'NO_SOLVENTADA',
                version_origen: 1,
                version_solventada: null,
              },
            ],
          },
        ],
      },
    ],
  });

  // CUCSH 2026 (AUTORIZADO bajo JEFA_2)
  const ctxCucsh2026: PoaContextoSeed = {
    poaId: poaCucshActual.id,
    poaEstado: EstadoPoa.AUTORIZADO,
    anioFiscal: anioActual,
    centroClave: 'CUCSH',
    jefaUsuarioId: SEED_IDS.usuarios.jefa2,
    enviadoPorUsuarioId: SEED_IDS.usuarios.contralorCucsh,
  };

  await crearActividadConSubactividades(ctxCucsh2026, {
    folio: '001',
    titulo:
      'Auditoría al Acervo Bibliográfico y Adquisiciones Editoriales (CUCSH)',
    justificacion:
      'Verificar el registro patrimonial de material bibliográfico adquirido.',
    objetivo_general:
      'Asegurar la catalogación y resguardo en bibliotecas divisionales.',
    objetivos_part: '- Cotejo de facturas.\n- Muestreo físico en estantería.',
    meta_proyecto: 'Revisar el 100% de adquisiciones del año.',
    indicadores: 'Porcentaje de ejemplares catalogados.',
    es_rezago: false,
    auditores_ids: [audCucsh],
    sub_actividades: [
      {
        numero_orden: '1.1',
        descripcion_tarea:
          'Muestreo físico de acervo adquirido contra facturas de editoriales',
        estado_operativo: EstadoSubActividad.EN_REVISION,
        tipo: TipoActividad.AUDITORIA,
        fecha_inicio: subDays(hoy, 15),
        fecha_termino: addDays(hoy, 13), // A_TIEMPO
        entregas: [
          {
            version: 1,
            estado_dictamen: EstadoDictamen.EN_REVISION,
            comentarios_entrega:
              'Cédula de muestreo físico y copia de facturas.',
            comentario_dictamen: null,
            fecha_envio: subDays(hoy, 1),
            fecha_dictamen: null,
            evidencias: [
              {
                nombre_original: 'muestreo_acervo_cucsh.pdf',
                peso_bytes: 2048000,
                tipo_mime: MIME.PDF,
                fecha_creacion: subDays(hoy, 1),
              },
            ],
            observaciones: [],
          },
        ],
      },
      {
        numero_orden: '1.2',
        descripcion_tarea:
          'Revisión de bajas por deterioro o extravío en biblioteca central',
        estado_operativo: EstadoSubActividad.CONCLUIDA,
        tipo: TipoActividad.REVISION,
        fecha_inicio: subDays(hoy, 26),
        fecha_termino: subDays(hoy, 2), // CRITICO (pero concluida)
        entregas: [
          {
            version: 1,
            estado_dictamen: EstadoDictamen.APROBADA,
            comentarios_entrega:
              'Actas de baja autorizadas por comité bibliotecario.',
            comentario_dictamen: 'Aprobado sin pendientes.',
            autorizada_con_pendientes: false,
            fecha_envio: subDays(hoy, 6),
            fecha_dictamen: subDays(hoy, 3),
            evidencias: [
              {
                nombre_original: 'actas_baja_biblioteca_cucsh.pdf',
                peso_bytes: 1580000,
                tipo_mime: MIME.PDF,
                fecha_creacion: subDays(hoy, 6),
              },
            ],
            observaciones: [],
          },
        ],
      },
    ],
  });

  await crearActividadConSubactividades(ctxCucsh2026, {
    folio: '002',
    titulo: 'Revisión de Eventos Académicos y Gastos de Representación (CUCSH)',
    justificacion: 'Comprobar la comprobación fiscal de congresos y coloquios.',
    objetivo_general:
      'Validar que los gastos se ajusten al presupuesto autorizado.',
    objetivos_part:
      '- Revisión de facturas de hospedaje.\n- Listas de asistencia.',
    meta_proyecto: 'Auditar 10 eventos académicos mayores.',
    indicadores: 'Porcentaje de comprobaciones sin observación.',
    es_rezago: false,
    auditores_ids: [audCucsh],
    sub_actividades: [
      {
        numero_orden: '2.1',
        descripcion_tarea:
          'Validación de comprobantes de viáticos y pasajes de ponentes',
        estado_operativo: EstadoSubActividad.EN_PROGRESO,
        tipo: TipoActividad.REVISION,
        fecha_inicio: subDays(hoy, 12),
        fecha_termino: addDays(hoy, 2), // PRECAUCION
      },
      {
        numero_orden: '2.2',
        descripcion_tarea:
          'Cotejo de contratos de arrendamiento de equipo audiovisual',
        estado_operativo: EstadoSubActividad.SOLICITADO,
        tipo: TipoActividad.AUDITORIA,
        fecha_inicio: subDays(hoy, 2),
        fecha_termino: addDays(hoy, 14), // A_TIEMPO
      },
    ],
  });

  // CUTONALA 2026 (EN_REVISION bajo JEFA_2 - solo SIN_EMPEZAR)
  const ctxCutonala2026: PoaContextoSeed = {
    poaId: poaCutonalaActual.id,
    poaEstado: EstadoPoa.EN_REVISION,
    anioFiscal: anioActual,
    centroClave: 'CUTONALA',
    jefaUsuarioId: SEED_IDS.usuarios.jefa2,
  };

  await crearActividadConSubactividades(ctxCutonala2026, {
    folio: '001',
    titulo:
      'Auditoría al Consumo de Energía Solar y Sustentabilidad (CUTONALA)',
    justificacion:
      'Evaluar el mantenimiento de paneles fotovoltaicos y ahorro energético.',
    objetivo_general:
      'Comprobar los reportes de generación y contratos de mantenimiento.',
    objetivos_part: '- Revisión de medidores.\n- Validación de garantías.',
    meta_proyecto: 'Evaluar 100% de instalaciones solares.',
    indicadores: 'Porcentaje de cumplimiento de mantenimiento preventivo.',
    es_rezago: false,
    auditores_ids: [audCutonala],
    sub_actividades: [
      {
        numero_orden: '1.1',
        descripcion_tarea:
          'Recopilación de lecturas de generación fotovoltaica y contratos',
        estado_operativo: EstadoSubActividad.SIN_EMPEZAR,
        tipo: TipoActividad.REVISION,
        fecha_inicio: clampFechaEnAnioFiscal(addDays(hoy, 2), anioActual),
        fecha_termino: clampFechaEnAnioFiscal(addDays(hoy, 10), anioActual),
      },
      {
        numero_orden: '1.2',
        descripcion_tarea:
          'Inspección física de inversores y bitácoras de mantenimiento',
        estado_operativo: EstadoSubActividad.SIN_EMPEZAR,
        tipo: TipoActividad.AUDITORIA,
        fecha_inicio: clampFechaEnAnioFiscal(addDays(hoy, 5), anioActual),
        fecha_termino: clampFechaEnAnioFiscal(addDays(hoy, 15), anioActual),
      },
    ],
  });

  console.log('\n======================================================');
  console.log('🎉 ¡SIEMBRA MULTI-JEFA COMPLETADA CON ÉXITO!');
  console.log('======================================================');
  console.log(`  - CONTRALOR_GENERAL (${SEED_IDS.usuarios.contralorGeneral}): admin@contraloria.udg.mx`);
  console.log(`  - JEFA_1 (${SEED_IDS.usuarios.jefa1}): CUCEI, CUVALLES, CUCEA (vacante c/1 auditor)`);
  console.log(
    `  - JEFA_2 (${SEED_IDS.usuarios.jefa2}): CUCS, CUCSH, CUTONALA`,
  );
  console.log(`  - Contralor ACTIVO sin centro: contralor.sincentro@udg.mx`);
  console.log(`  - Contralor INACTIVO (histórico CUCEA): contralor.cucea@udg.mx`);
  console.log(
    `  - Caso (a) AUDITORIA V1 EN_REVISION: ${SEED_IDS.subactividades.casoAAuditoriaV1EnRevision}`,
  );
  console.log(
    `  - Caso (b) AUDITORIA V3 EN_REVISION: ${SEED_IDS.subactividades.casoBAuditoriaV3EnRevision}`,
  );
  console.log(
    `  - Caso (c) REVISION  V1 EN_REVISION: ${SEED_IDS.subactividades.casoCRevisionV1EnRevision}`,
  );
  console.log(
    `  - Caso (d) AUDITORIA CONCLUIDA c/salvedades: ${SEED_IDS.subactividades.casoDConcluidaSalvedades}`,
  );
  console.log(
    `  - Rezago CUCEI EN_REVISION V2: ${SEED_IDS.subactividades.cuceiRezagoEnRevisionV2}`,
  );
  console.log(
    `  - Caso JEFA_2 CUCEA EN_REVISION V2: ${SEED_IDS.subactividades.jefa2CuceaEnRevisionV2}`,
  );
  console.log('======================================================\n');
}

void main()
  .catch((e: unknown) => {
    console.error('❌ Error fatal en el proceso de Seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
