'use client';

import { useState } from 'react';
import { obtenerTerminologiaActividad } from '@/lib/terminologia-actividad';
import type { AcordeonSolventadasProps } from '@/types/subactividades-supervision-contratos';

export function AcordeonSolventadas({
  tipo,
  items,
  permiteReapertura,
  abiertoPorDefecto = false,
  onReabrir,
}: AcordeonSolventadasProps) {
  const [abierto, setAbierto] = useState(abiertoPorDefecto);

  if (items.length === 0) return null;

  const terminologia = obtenerTerminologiaActividad(tipo);
  const tituloHeader = permiteReapertura
    ? terminologia.formatearHeaderSolventadasJefa(items.length)
    : terminologia.formatearHeaderSolventadasContralor(items.length);

  return (
    <div className="overflow-hidden rounded-xl border border-emerald-200 bg-emerald-50/40">
      <button
        type="button"
        aria-expanded={abierto}
        onClick={() => setAbierto((prev) => !prev)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-emerald-50"
      >
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"
          >
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
            </svg>
          </span>
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-900">
            {tituloHeader}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden text-[11px] font-medium text-emerald-700 sm:inline">
            {permiteReapertura
              ? 'Ver o reabrir en caso de regresión'
              : abierto
                ? 'Ocultar detalle'
                : 'Ver detalle'}
          </span>
          <svg
            aria-hidden="true"
            className={`h-4 w-4 text-emerald-700 transition-transform duration-200 ${
              abierto ? 'rotate-180' : ''
            }`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </button>

      {abierto && (
        <ul className="space-y-3 border-t border-emerald-100 bg-white/80 p-4">
          {items.map((item) => (
            <li
              key={item.id}
              className="rounded-xl border border-emerald-200/80 bg-white p-4 shadow-xs"
            >
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-black text-emerald-800">
                    {item.correlativoCorto}
                  </span>
                  {item.versionSolventada !== null && (
                    <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                      Solventada en V{item.versionSolventada}
                    </span>
                  )}
                  <span className="text-[11px] font-medium text-slate-400">
                    Origen: V{item.versionOrigen}
                  </span>
                </div>

                {permiteReapertura && onReabrir && (
                  <button
                    type="button"
                    onClick={() => onReabrir(item.numeroSecuencia)}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800 transition hover:bg-amber-100"
                  >
                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                      />
                    </svg>
                    Reabrir por regresión
                  </button>
                )}
              </div>

              <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-600">
                {item.descripcion}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}