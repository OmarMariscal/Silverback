// frontend/src/types/subactividades-supervision-api.ts
// Alias limpios de los contratos DTO (snake_case) generados desde docs/sprints/03-supervision-jefa/openapi.yaml.
// Cualquier cambio incompatible en el contrato OpenAPI provocará error de compilación en tiempo de build (Contract-First).

import type { components, operations } from './generated/supervision-jefa';

// ==========================================
// 1. ENUMS Y TIPOS BASE DEL CONTRATO
// ==========================================

export type TipoSubActividadApi = components['schemas']['TipoSubActividad'];
export type EstadoSubActividadSupervisionApi = components['schemas']['EstadoSubActividad'];
export type EstadoDictamenSupervisionApi = components['schemas']['EstadoDictamen'];
export type EstadoSolvenciaEvaluacionApi = components['schemas']['EstadoSolvenciaEvaluacion'];
export type EstadoSolvenciaNuevaApi = components['schemas']['EstadoSolvenciaNueva'];
export type EstadoSemaforoSupervisionApi = components['schemas']['EstadoSemaforo'];
export type CodigoDeViolacionApi = components['schemas']['CodigoDeViolacion'];

export type LinkDescargaModoApi = NonNullable<
  operations['SubactividadesEjecucionController_getLinkDescarga']['parameters']['query']
>['modo'];

// ==========================================
// 2. SCHEMAS DE ERROR Y METADATOS COMUNES
// ==========================================

export type HttpErrorDto = components['schemas']['HttpErrorDto'];
export type DictaminadorResumenDto = components['schemas']['DictaminadorResumenDto'];
export type EnviadoPorSupervisionApiDto = DictaminadorResumenDto;
export type PeriodoEjecucionDto = components['schemas']['PeriodoEjecucionDto'];
export type ResumenObservacionesDto = components['schemas']['ResumenObservacionesDto'];

export interface DetallesConfirmacionSalvedadesDto {
  pendientes_totales: number;
  no_solventadas: number;
  parcialmente_solventadas: number;
}

// ==========================================
// 3. MÓDULO DE SUPERVISIÓN Y DICTAMEN (JEFA)
// ==========================================

export type EvidenciaSupervisionDto = components['schemas']['EvidenciaSupervisionDto'];
export type ObservacionSupervisionDto = components['schemas']['ObservacionSupervisionDto'];
export type HistorialVersionSupervisionDto = components['schemas']['HistorialVersionDto'];
export type MetaCabeceraSupervisionDto = components['schemas']['MetaCabeceraSupervisionDto'];
export type InformacionPlantelSupervisionDto = Omit<
  components['schemas']['InformacionPlantelSupervisionDto'],
  'contralor_nombre'
> & {
  contralor_nombre: string | null;
};

export type EntregaSupervisionActualDto =
  | (NonNullable<components['schemas']['EntregaSupervisionActualDto']> & {
      enviado_por?: EnviadoPorSupervisionApiDto | null;
    })
  | null;

export type VistaSupervisionResponseDto = Omit<
  components['schemas']['VistaSupervisionResponseDto'],
  'informacion_plantel' | 'entrega_actual'
> & {
  informacion_plantel: InformacionPlantelSupervisionDto;
  entrega_actual: EntregaSupervisionActualDto;
};

export type EvaluacionObservacionArrastradaDto =
  components['schemas']['EvaluacionObservacionArrastradaDto'];
export type NuevaObservacionDictamenDto = components['schemas']['NuevaObservacionDictamenDto'];
export type DictaminarDevolucionRequestDto =
  components['schemas']['DictaminarDevolucionRequestDto'];
export type DictaminarAutorizacionRequestDto =
  components['schemas']['DictaminarAutorizacionRequestDto'];

export type DictamenDevolucionResponseDto =
  components['schemas']['DictamenDevolucionResponseDto'];
export type DictamenAutorizacionResponseDto =
  components['schemas']['DictamenAutorizacionResponseDto'];

// ==========================================
// 4. ENDPOINTS COMPARTIDOS ACTUALIZADOS (SPRINT 3)
// ==========================================

export type VistaEntregaContratoDto = components['schemas']['VistaEntregaResponseDto'];
export type HistorialIndexContratoDto = components['schemas']['HistorialIndexResponseDto'];
export type VersionDetalleContratoDto =
  components['schemas']['VersionDetalleResponseDto'] & {
    enviado_por?: EnviadoPorSupervisionApiDto | null;
  };
export type LinkDescargaContratoDto = components['schemas']['LinkDescargaResponseDto'];
