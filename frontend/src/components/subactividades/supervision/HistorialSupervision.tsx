'use client';

import type {
  HistorialSupervisionProps,
  NodoHistorialSupervisionUI,
} from '@/types/subactividades-supervision-contratos';

const CLASE_PUNTO: Record<NodoHistorialSupervisionUI['colorPunto'], string> = {
  blue: 'bg-blue-600',
  emerald: 'bg-emerald-500',
  red: 'bg-red-500',
  slate: 'bg-slate-400',
};

export function HistorialSupervision({
  nodos,
  onVolverAVersionActual,
  estaEnVersionHistorica,
}: HistorialSupervisionProps) {
  return (
    <section
      aria-labelledby="historial-supervision-heading"
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      <div className="mb-6 flex items-center justify-between gap-2">
        <h2
          id="historial-supervision-heading"
          className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-slate-500"
        >
          <svg className="h-4 w-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          Historial de Revisiones
        </h2>

        {estaEnVersionHistorica && onVolverAVersionActual && (
          <button
            type="button"
            onClick={onVolverAVersionActual}
            className="text-xs font-bold text-indigo-600 transition hover:text-indigo-800 hover:underline"
          >
            Ir a actual
          </button>
        )}
      </div>

      {nodos.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-sm italic text-slate-400">
          Aún no existen entregas registradas para esta subactividad.
        </p>
      ) : (
        <ol className="relative ml-2 space-y-4 border-l-2 border-slate-100">
          {nodos.map((nodo) => {
            const activo = nodo.estaSeleccionada;
            return (
              <li key={nodo.idVersion} className="relative pl-5">
                <span
                  aria-hidden="true"
                  className={`absolute -left-[9px] top-4 flex h-4 w-4 items-center justify-center rounded-full ring-4 ring-white shadow-sm ${CLASE_PUNTO[nodo.colorPunto]}`}
                >
                  {activo && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                </span>

                <div
                  className={`rounded-xl border p-3.5 transition-all ${
                    activo
                      ? 'border-indigo-200 bg-indigo-50/70 shadow-sm ring-1 ring-indigo-500/10'
                      : 'border-slate-100 bg-slate-50/50 hover:border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <p
                    className={`text-sm font-bold leading-snug ${
                      activo ? 'text-indigo-950' : 'text-slate-800'
                    }`}
                  >
                    {nodo.tituloEvento}
                  </p>
                  <p className="mt-1 text-xs font-medium text-slate-500">{nodo.fechaTexto}</p>

                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    {nodo.esVersionActual && (
                      <span className="rounded bg-slate-200/80 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-700">
                        Versión Actual
                      </span>
                    )}
                    {activo && (
                      <span className="rounded bg-indigo-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                        Visualizando
                      </span>
                    )}
                    {nodo.autorizadaConPendientes && (
                      <span className="rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-800">
                        Con Salvedades
                      </span>
                    )}
                    {nodo.etiquetaSecundaria && (
                      <span className="rounded bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                        {nodo.etiquetaSecundaria}
                      </span>
                    )}
                  </div>

                  {!activo && (
                    <div className="mt-2.5 pt-2 border-t border-slate-200/60">
                      <button
                        type="button"
                        onClick={() => nodo.onSeleccionarVersion(nodo.idVersion)}
                        className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 transition hover:text-indigo-800"
                      >
                        {nodo.esVersionActual
                          ? `Volver a versión actual (V${nodo.numeroVersion})`
                          : `Ver dictamen inmutable (V${nodo.numeroVersion})`}
                        <span aria-hidden="true">↗</span>
                      </button>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}