import { ContextoSeguridadUsuario } from '@core/interfaces/contexto-seguridad-usuario.interface';

export interface FiltrosSupervisionCentros {
  /** Contexto de seguridad para aplicar ScopeSeguridadPrisma.whereCentroPermitido */
  ctx: ContextoSeguridadUsuario;
  /** Año fiscal considerado "vigente" para el resumen de cada centro */
  anioFiscal: number;
  /** Máximo de años históricos a devolver por centro */
  historicLimit: number;
}