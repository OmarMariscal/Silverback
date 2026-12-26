'use client';

import { obtenerTerminologiaActividad } from '@/lib/terminologia-actividad';
import type {
  ObservacionSoloLecturaUI,
  ObservacionSolventadaUI,
  VistaSoloLecturaSupervisionProps,
} from '@/types/subactividades-supervision-contratos';
import { AcordeonSolventadas } from './AcordeonSolventadas';

const CLASE_BANNER: Record<VistaSoloLecturaSupervisionProps['colorBanner'], string> = {
  emerald: 'border-emerald-200 bg-emerald-50 text-emerald-950',
  red: 'border-red-200 bg-red-50 text-red-950',
  purple: 'border-purple-200 bg-purple-50 text-purple-950',
  slate: 'border-slate-200 bg-slate-100 text-slate-900',
  amber: 'border-amber-200 bg-amber-50 text-amber-950',
};

const ETIQUETA_SOLVENCIA: Record<ObservacionSoloLecturaUI['estadoSolvencia'], string> = {
  NO_SOLVENTADA: 'No Solventada',
  PARCIALMENTE_SOLVENTADA: 'Parcialmente Solventada',
  SOLVENTADA: 'Solventada',
};

const CLASE_BADGE_SOLVENCIA: Record<ObservacionSoloLecturaUI['estadoSolvencia'], string> = {
  NO_SOLVENTADA: 'bg-red-100 text-red-700 border-red-200',
  PARCIALMENTE_SOLVENTADA: 'bg-amber-100 text-amber-800 border-amber-200',
  SOLVENTADA: 'bg-emerald-100 text-emerald-800 border-emerald-200',
};

export function VistaSoloLecturaSupervision({
  tipo,
  etiquetaBanner,
  subtituloBanner,
  colorBanner,
  versionNumero,
  autorizadaConPendientes,
  cantidadPendientesAlCierre,
  comentarioDictamen,
  dictaminadoPorNombre,
  fechaDictamenTexto,
  observaciones,
}: VistaSoloLecturaSupervisionProps) {
  const terminologia = obtenerTerminologiaActividad(tipo);

  const abiertas = observaciones.filter((obs) => obs.estadoSolvencia !== 'SOLVENTADA');
  const solventadas: ObservacionSolventadaUI[] = observaciones
    .filter((obs) => obs.estadoSolvencia === 'SOLVENTADA')
    .map((obs) => ({
      id: obs.id,
      numeroSecuencia: obs.numeroSecuencia,
      correlativo: terminologia.formatearCorrelativo(obs.numeroSecuencia),
      correlativoCorto: obs.correlativoCorto,
      descripcion: obs.descripcion,
      versionOrigen: obs.versionOrigen,
      versionSolventada: obs.versionSolventada,
    }));

  return (
    <section className="space-y-5" aria-label="Dictamen en modo solo lectura">
      <div
        className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-5 shadow-xs ${CLASE_BANNER[colorBanner]}`}
      >
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-black">{etiquetaBanner}</h2>
            {autorizadaConPendientes && (
              <span className="rounded-md border border-amber-300 bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-900">
                Con Salvedades ({cantidadPendientesAlCierre}{' '}
                {cantidadPendientesAlCierre === 1 ? 'pendiente' : 'pendientes'})
              </span>
            )}
          </div>
          <p className="text-sm opacity-90">{subtituloBanner}</p>
        </div>

        <span className="rounded-lg border border-current/20 bg-white/80 px-3 py-1.5 text-xs font-bold uppercase tracking-widest">
          Solo Lectura
        </span>
      </div>

      {(comentarioDictamen || observaciones.length > 0) && (
        <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-4">
            <h3 className="text-lg font-bold text-slate-900">
              Dictamen Registrado{versionNumero ? ` (V${versionNumero})` : ''}
            </h3>
            {fechaDictamenTexto && (
              <span className="text-xs font-medium text-slate-500">
                Emitido el {fechaDictamenTexto}
              </span>
            )}
          </div>

          {comentarioDictamen && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-950">
              <p className="mb-1 text-xs font-bold uppercase tracking-wider text-amber-800">
                {autorizadaConPendientes ? 'Justificación de Cierre con Salvedades' : 'Comentario de Jefatura'}
                {dictaminadoPorNombre ? ` (${dictaminadoPorNombre})` : ''}
              </p>
              <p className="whitespace-pre-wrap leading-relaxed">&ldquo;{comentarioDictamen}&rdquo;</p>
            </div>
          )}

          {abiertas.length > 0 && (
            <div className="space-y-3">
              <p className="text-xs font-bold uppercase tracking-widest text-slate-500">
                {terminologia.sustantivoPlural} sin solventar ({abiertas.length})
              </p>
              <ul className="space-y-3">
                {abiertas.map((obs) => (
                  <li
                    key={obs.id}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-4"
                  >
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-black text-slate-800">
                          {obs.correlativoCorto}
                        </span>
                        <span className="text-[11px] font-medium text-slate-500">
                          Origen: V{obs.versionOrigen}
                        </span>
                      </div>
                      <span
                        className={`rounded-md border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${CLASE_BADGE_SOLVENCIA[obs.estadoSolvencia]}`}
                      >
                        {ETIQUETA_SOLVENCIA[obs.estadoSolvencia]}
                      </span>
                    </div>
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                      {obs.descripcion}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <AcordeonSolventadas
            tipo={tipo}
            items={solventadas}
            permiteReapertura={false}
            abiertoPorDefecto={abiertas.length === 0}
          />
        </div>
      )}
    </section>
  );
}