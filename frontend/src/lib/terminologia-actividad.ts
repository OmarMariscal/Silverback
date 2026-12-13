// frontend/src/lib/terminologia-actividad.ts
// Diccionario semántico obligatorio por tipo de subactividad (AGENTS.md / 05-arquitectura-frontend.md).
// Regla de negocio:
//   - AUDITORIA -> Observación / Observaciones (Obs)
//   - REVISION  -> Recomendación / Recomendaciones (Rec)

export type TipoActividadSemantica = 'AUDITORIA' | 'REVISION';

export interface TerminologiaActividad {
  tipo: TipoActividadSemantica;
  etiquetaTipo: string;
  etiquetaTipoUpper: string;
  claseBadgeTipo: string;
  sustantivoSingular: string;
  sustantivoSingularLower: string;
  sustantivoPlural: string;
  sustantivoPluralLower: string;
  abreviatura: string;
  tituloPanelDictamen: string;
  subtituloPanelDictamen: string;
  textoReglaArrastradas: string;
  etiquetaGrupoActivas: string;
  etiquetaBtnDevolver: string;
  etiquetaConfirmacionSalvedadesTitulo: string;
  formatearCorrelativo: (numero: number) => string;
  formatearCorrelativoCorto: (numero: number) => string;
  formatearBtnAnadir: (numero: number) => string;
  formatearHeaderSolventadasJefa: (cantidad: number) => string;
  formatearHeaderSolventadasContralor: (cantidad: number) => string;
}

const DICCIONARIO_POR_TIPO: Record<TipoActividadSemantica, TerminologiaActividad> = {
  AUDITORIA: {
    tipo: 'AUDITORIA',
    etiquetaTipo: 'Auditoría',
    etiquetaTipoUpper: 'AUDITORÍA',
    claseBadgeTipo: 'bg-purple-50 text-purple-700 border-purple-200',
    sustantivoSingular: 'Observación',
    sustantivoSingularLower: 'observación',
    sustantivoPlural: 'Observaciones',
    sustantivoPluralLower: 'observaciones',
    abreviatura: 'Obs',
    tituloPanelDictamen: 'Dictamen de Supervisión y Observaciones',
    subtituloPanelDictamen:
      'Evalúa la solvencia de los hallazgos acumulados o registra nuevas observaciones para esta versión.',
    textoReglaArrastradas:
      'Las observaciones arrastradas conservan su número y no pueden eliminarse',
    etiquetaGrupoActivas: 'Observaciones en Seguimiento y Nuevas',
    etiquetaBtnDevolver: 'Registrar Observaciones y Devolver',
    etiquetaConfirmacionSalvedadesTitulo: 'Existen observaciones sin solventar por completo',
    formatearCorrelativo: (numero) => `Observación #${numero}`,
    formatearCorrelativoCorto: (numero) => `Obs #${numero}`,
    formatearBtnAnadir: (numero) => `Añadir Observación (#${numero})`,
    formatearHeaderSolventadasJefa: (cantidad) =>
      `Observaciones Solventadas Anteriormente (${cantidad})`,
    formatearHeaderSolventadasContralor: (cantidad) =>
      `Observaciones Solventadas (${cantidad})`,
  },
  REVISION: {
    tipo: 'REVISION',
    etiquetaTipo: 'Revisión',
    etiquetaTipoUpper: 'REVISIÓN',
    claseBadgeTipo: 'bg-sky-50 text-sky-700 border-sky-200',
    sustantivoSingular: 'Recomendación',
    sustantivoSingularLower: 'recomendación',
    sustantivoPlural: 'Recomendaciones',
    sustantivoPluralLower: 'recomendaciones',
    abreviatura: 'Rec',
    tituloPanelDictamen: 'Dictamen de Supervisión y Recomendaciones',
    subtituloPanelDictamen:
      'Evalúa la solvencia de los hallazgos acumulados o registra nuevas recomendaciones para esta versión.',
    textoReglaArrastradas:
      'Las recomendaciones arrastradas conservan su número y no pueden eliminarse',
    etiquetaGrupoActivas: 'Recomendaciones en Seguimiento y Nuevas',
    etiquetaBtnDevolver: 'Registrar Recomendaciones y Devolver',
    etiquetaConfirmacionSalvedadesTitulo: 'Existen recomendaciones sin solventar por completo',
    formatearCorrelativo: (numero) => `Recomendación #${numero}`,
    formatearCorrelativoCorto: (numero) => `Rec #${numero}`,
    formatearBtnAnadir: (numero) => `Añadir Recomendación (#${numero})`,
    formatearHeaderSolventadasJefa: (cantidad) =>
      `Recomendaciones Solventadas Anteriormente (${cantidad})`,
    formatearHeaderSolventadasContralor: (cantidad) =>
      `Recomendaciones Solventadas (${cantidad})`,
  },
};

/**
 * Obtiene el diccionario terminológico completo para AUDITORIA o REVISION.
 */
export function obtenerTerminologiaActividad(
  tipo?: TipoActividadSemantica | null,
): TerminologiaActividad {
  return DICCIONARIO_POR_TIPO[tipo === 'REVISION' ? 'REVISION' : 'AUDITORIA'];
}
