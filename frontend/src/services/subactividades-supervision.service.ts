// frontend/src/services/subactividades-supervision.service.ts
// Servicio HTTP puro para el módulo de Supervisión y Dictamen de Subactividades (Rol JEFA).
// Sigue el contrato Contract-First definido en docs/sprints/03-supervision-jefa/openapi.yaml.
// Funciona tanto contra Stoplight Prism (:4010) como contra NestJS (:3000) sin mocks manuales.

import { api } from './api';
import type {
  DictamenAutorizacionResponseDto,
  DictamenDevolucionResponseDto,
  DictaminarAutorizacionRequestDto,
  DictaminarDevolucionRequestDto,
  VistaSupervisionResponseDto,
} from '@/types/subactividades-supervision-api';

export interface SupervisionRequestOptions {
  /** Header opcional Prefer para probar ejemplos/errores específicos en Stoplight Prism */
  prefer?: string;
}

function construirHeadersOpcionales(options?: SupervisionRequestOptions) {
  return options?.prefer ? { Prefer: options.prefer } : undefined;
}

export const subactividadesSupervisionService = {
  /**
   * GET /api/v1/sub-actividades/:subActividadId/vista-supervision
   * Obtiene el detalle operativo completo de supervisión, evidencias, observaciones acumulativas e historial.
   */
  getVistaSupervision: async (
    subActividadId: string,
    options?: SupervisionRequestOptions,
  ): Promise<VistaSupervisionResponseDto> => {
    const response = await api.get<VistaSupervisionResponseDto>(
      `/sub-actividades/${subActividadId}/vista-supervision`,
      { headers: construirHeadersOpcionales(options) },
    );
    return response.data;
  },

  /**
   * POST /api/v1/sub-actividades/:subActividadId/dictamen/devolver
   * Emite dictamen de devolución persistiendo el snapshot inmutable de observaciones arrastradas y nuevas.
   */
  devolverSubActividad: async (
    subActividadId: string,
    payload: DictaminarDevolucionRequestDto,
    options?: SupervisionRequestOptions,
  ): Promise<DictamenDevolucionResponseDto> => {
    const response = await api.post<DictamenDevolucionResponseDto>(
      `/sub-actividades/${subActividadId}/dictamen/devolver`,
      payload,
      { headers: construirHeadersOpcionales(options) },
    );
    return response.data;
  },

  /**
   * POST /api/v1/sub-actividades/:subActividadId/dictamen/autorizar
   * Concluye la subactividad de forma limpia o con salvedades explícitas (forzar_autorizacion_con_pendientes).
   */
  autorizarSubActividad: async (
    subActividadId: string,
    payload: DictaminarAutorizacionRequestDto,
    options?: SupervisionRequestOptions,
  ): Promise<DictamenAutorizacionResponseDto> => {
    const response = await api.post<DictamenAutorizacionResponseDto>(
      `/sub-actividades/${subActividadId}/dictamen/autorizar`,
      payload,
      { headers: construirHeadersOpcionales(options) },
    );
    return response.data;
  },
};
