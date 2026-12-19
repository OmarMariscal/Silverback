'use client';

import Link from 'next/link';
import type { CabeceraSupervisionProps } from '@/types/subactividades-supervision-contratos';

type EstiloSemaforo = { badge: string; punto: string };

const CLASES_SEMAFORO: Record<string, EstiloSemaforo> = {
  A_TIEMPO: {
    badge: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    punto: 'bg-emerald-500',
  },
  PRECAUCION: {
    badge: 'border-amber-200 bg-amber-50 text-amber-800',
    punto: 'bg-amber-500',
  },
  CRITICO: {
    badge: 'border-red-200 bg-red-50 text-red-700',
    punto: 'bg-red-500 animate-pulse',
  },
};

const ESTILO_DEFAULT: EstiloSemaforo = {
  badge: 'border-slate-200 bg-slate-100 text-slate-600',
  punto: 'bg-slate-400',
};


export function CabeceraSupervision({
  folio,
  titulo,
  tipoEtiqueta,
  claseBadgeTipo,
  centroClave,
  versionTexto,
  semaforo,
  etiquetaSemaforo,
  permiteDictamen,
  esRezago,
  breadcrumbs,
}: CabeceraSupervisionProps) {
  const estiloSemaforo = CLASES_SEMAFORO[semaforo] ?? ESTILO_DEFAULT;

  return (
    <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <nav
        aria-label="Ruta de navegación"
        className="mb-4 flex flex-wrap items-center gap-2 text-sm font-medium text-slate-500"
      >
        {breadcrumbs.map((crumb, index) => (
          <span key={`${crumb.etiqueta}-${index}`} className="inline-flex items-center gap-2">
            {index > 0 && (
              <span aria-hidden="true" className="text-slate-300">
                /
              </span>
            )}
            {crumb.esActual || !crumb.href ? (
              <span
                aria-current={crumb.esActual ? 'page' : undefined}
                className="rounded-md bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-800"
              >
                {crumb.etiqueta}
              </span>
            ) : (
              <Link
                href={crumb.href}
                className="transition-colors hover:text-indigo-700 focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                {crumb.etiqueta}
              </Link>
            )}
          </span>
        ))}
      </nav>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-4xl">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-700">
            Supervisión y Dictamen de Subactividad
          </p>
          <h1 className="mt-1.5 text-2xl font-black leading-tight tracking-tight text-slate-900 sm:text-3xl">
            {titulo}
          </h1>
        </div>

        <Link
          href="/jefa/actividades"
          className="inline-flex shrink-0 items-center justify-center gap-2 self-start rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
          </svg>
          Volver al Directorio
        </Link>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-5">
        <span className="rounded-lg border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-slate-700">
          Folio {folio}
        </span>

        <span
          className={`rounded-lg border px-3 py-1.5 text-xs font-bold uppercase tracking-wider ${claseBadgeTipo}`}
        >
          {tipoEtiqueta}
        </span>

        <span className="rounded-lg border border-indigo-100 bg-indigo-50 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-indigo-700">
          {centroClave}
        </span>

        <span className="rounded-lg border border-blue-100 bg-blue-50 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-blue-700">
          {versionTexto}
        </span>

        <span
          className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-bold ${estiloSemaforo.badge}`}
        >
          <span className={`h-2 w-2 rounded-full ${estiloSemaforo.punto}`} aria-hidden="true" />
          {permiteDictamen ? `Pendiente de Dictamen • ${etiquetaSemaforo}` : etiquetaSemaforo}
        </span>

        {esRezago && (
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-red-700">
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M12 9v2m0 4h.01M10.29 3.86l-7.4 12.82A1.5 1.5 0 004.19 19h14.8a1.5 1.5 0 001.3-2.32l-7.4-12.82a1.5 1.5 0 00-2.6 0z"
              />
            </svg>
            Rezago
          </span>
        )}
      </div>
    </header>
  );
}