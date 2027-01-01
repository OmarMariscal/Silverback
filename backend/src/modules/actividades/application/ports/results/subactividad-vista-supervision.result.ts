import { EstadosActividades } from '@domain/actividad/estados-actividades.enum';
import { EstadosDictamen } from '@domain/actividad/estados-dictamen.enum';
import { EstadosSolvencia } from '@domain/actividad/estados-solvencia.enum';
import { TipoSubActividad } from '@domain/actividad/tipos-de-actividades.enum';
import { EstadosPoa } from '@domain/poa/estados-poa.enum';

export interface EvidenciaSupervisionRaw {
  id: string;
  nombre_original: string;
  peso_bytes: number;
  tipo_mime: string;
  fecha_creacion: Date;
}

export interface ObservacionSupervisionRaw {
  id: string;
  numero_secuencia: number;
  descripcion: string;
  estado_solvencia: EstadosSolvencia;
  version_origen: number;
  version_solventada: number | null;
}

export interface DictaminadorResumenRaw {
  id: string;
  nombre_completo: string;
}

export interface EntregaSupervisionActualRaw {
  entrega_id: string;
  version: number;
  estado_dictamen: EstadosDictamen;
  fecha_envio: Date;
  fecha_dictamen: Date | null;
  comentarios_entrega: string | null;
  comentario_dictamen: string | null;
  autorizada_con_pendientes: boolean;
  dictaminado_por: DictaminadorResumenRaw | null;
  enviado_por: DictaminadorResumenRaw | null;
  evidencias: EvidenciaSupervisionRaw[];
}

export interface HistorialVersionSupervisionRaw {
  id: string;
  version: number;
  estado_dictamen: EstadosDictamen;
  fecha_envio: Date;
  fecha_dictamen: Date | null;
  autorizada_con_pendientes: boolean;
  total_observaciones: number;
  total_evidencias: number;
}

export interface VistaSupervisionRaw {
  actividadId: string;
  actividadFolio: string;
  actividadTitulo: string;
  folio: string;
  titulo: string;
  tipo: TipoSubActividad;
  estadoActual: EstadosActividades;
  esRezago: boolean;
  centroId: string;
  centroClave: string;
  centroNombre: string;
  contralorNombre: string | null;
  fechaInicio: Date;
  fechaTermino: Date;
  duracionEstimadaSemanas: number;
  poaEstado: EstadosPoa;
  poaAnioFiscal: number;
  versionActual: number;
  entregaActual: EntregaSupervisionActualRaw | null;
  observacionesParaEvaluar: ObservacionSupervisionRaw[];
  historialVersiones: HistorialVersionSupervisionRaw[];
}
