'use client';

import type { InformacionPlantelProps } from '@/types/subactividades-supervision-contratos';

export function InformacionPlantel({
  centroClave,
  centroNombre,
  contralorNombre,
  periodoAsignadoTexto,
  duracionSemanasTexto,
  cierreGlobalPoaTexto,
}: InformacionPlantelProps) {
  return (
    <section
      aria-labelledby="info-plantel-heading"
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      <h2
        id="info-plantel-heading"
        className="mb-5 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-slate-500"
      >
        <svg className="h-4 w-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
          />
        </svg>
        Información del Plantel
      </h2>

      <dl className="space-y-4 text-sm">
        <div className="border-b border-slate-100 pb-3.5">
          <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Centro Universitario
          </dt>
          <dd className="mt-1 flex items-center gap-2 font-bold text-slate-800">
            <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-black text-indigo-700">
              {centroClave}
            </span>
            <span className="leading-snug">{centroNombre}</span>
          </dd>
        </div>

        <div className="border-b border-slate-100 pb-3.5">
          <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Contralor Responsable
          </dt>
          <dd className="mt-1 font-bold text-slate-800">{contralorNombre}</dd>
        </div>

        <div className="border-b border-slate-100 pb-3.5">
          <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Periodo Asignado
          </dt>
          <dd className="mt-1 font-bold text-slate-800">{periodoAsignadoTexto}</dd>
          {duracionSemanasTexto && (
            <dd className="mt-1 inline-block rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-semibold text-slate-600">
              Duración: {duracionSemanasTexto}
            </dd>
          )}
        </div>

        <div>
          <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Cierre Global POA
          </dt>
          <dd className="mt-1 flex items-center gap-1.5 font-bold text-slate-800">
            <svg className="h-4 w-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
            {cierreGlobalPoaTexto}
          </dd>
        </div>
      </dl>
    </section>
  );
}