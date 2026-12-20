'use client';

import type {
  EvidenciaSupervisionItemUI,
  PanelEvidenciasSupervisionProps,
  TipoIconoArchivoUI,
} from '@/types/subactividades-supervision-contratos';

const ESTILO_ICONO: Record<TipoIconoArchivoUI, { bg: string; label: string }> = {
  pdf: { bg: 'bg-red-50 text-red-600 border-red-100', label: 'PDF' },
  excel: { bg: 'bg-emerald-50 text-emerald-700 border-emerald-100', label: 'XLS' },
  word: { bg: 'bg-blue-50 text-blue-700 border-blue-100', label: 'DOC' },
  ppt: { bg: 'bg-orange-50 text-orange-700 border-orange-100', label: 'PPT' },
  zip: { bg: 'bg-amber-50 text-amber-700 border-amber-100', label: 'ZIP' },
  generico: { bg: 'bg-slate-100 text-slate-600 border-slate-200', label: 'FILE' },
};

function IconoTipoArchivo({ tipo }: { tipo: TipoIconoArchivoUI }) {
  const estilo = ESTILO_ICONO[tipo] ?? ESTILO_ICONO.generico;
  return (
    <span
      aria-hidden="true"
      className={`flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl border text-[10px] font-black tracking-wider ${estilo.bg}`}
    >
      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
          d="M7 3.75h6.5L19 9.25v11A1.75 1.75 0 0117.25 22h-10A1.75 1.75 0 015.5 20.25V5.5A1.75 1.75 0 017.25 3.75zM13 4v5.5h5.5"
        />
      </svg>
      <span className="mt-0.5 leading-none">{estilo.label}</span>
    </span>
  );
}

function SpinnerMini() {
  return (
    <svg className="h-3.5 w-3.5 animate-spin" fill="none" viewBox="0 0 24 24" aria-hidden="true">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
  );
}

export function PanelEvidenciasSupervision({
  versionNumero,
  fechaEnvioTexto,
  totalArchivosTexto,
  comentarioContralor,
  evidencias,
  onPrevisualizar,
  onDescargar,
}: PanelEvidenciasSupervisionProps) {
  return (
    <section
      aria-labelledby="panel-evidencias-heading"
      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-6 py-5">
        <div>
          <h2 id="panel-evidencias-heading" className="text-lg font-bold text-slate-900">
            Evidencias Recibidas para Revisión
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Documentos remitidos por el Contralor en la Versión {versionNumero} el {fechaEnvioTexto}.
          </p>
        </div>
        <span className="rounded-lg border border-indigo-100 bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
          {totalArchivosTexto}
        </span>
      </div>

      <div className="space-y-5 p-6">
        {evidencias.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-sm italic text-slate-500">
            No se adjuntaron evidencias documentales en esta entrega.
          </p>
        ) : (
          <ul className="space-y-3">
            {evidencias.map((ev: EvidenciaSupervisionItemUI) => (
              <li
                key={ev.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/50 p-4 transition-colors hover:border-slate-300 hover:bg-slate-50 sm:flex-row sm:items-center"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3.5">
                  <IconoTipoArchivo tipo={ev.tipoIcono} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-slate-800" title={ev.nombreOriginal}>
                      {ev.nombreOriginal}
                    </p>
                    <p className="mt-0.5 text-xs font-medium text-slate-500">
                      {ev.pesoFormateado} • {ev.etiquetaFormato} • {ev.fechaSubidaTexto}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {ev.permitePrevisualizacion && (
                    <button
                      type="button"
                      disabled={ev.estaCargandoPreview}
                      onClick={() => void onPrevisualizar(ev.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100 disabled:cursor-wait disabled:opacity-60"
                    >
                      {ev.estaCargandoPreview ? (
                        <>
                          <SpinnerMini />
                          Abriendo...
                        </>
                      ) : (
                        <>
                          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth="2"
                              d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                            />
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth="2"
                              d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                            />
                          </svg>
                          Previsualizar
                        </>
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={ev.estaDescargando}
                    onClick={() => void onDescargar(ev.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100 disabled:cursor-wait disabled:opacity-60"
                  >
                    {ev.estaDescargando ? (
                      <>
                        <SpinnerMini />
                        Descargando...
                      </>
                    ) : (
                      <>
                        <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                            d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                          />
                        </svg>
                        Descargar
                      </>
                    )}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {comentarioContralor && (
          <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-4 text-sm text-blue-950">
            <p className="text-xs font-bold uppercase tracking-wider text-blue-800">
              Comentario del Contralor (V{versionNumero})
            </p>
            <p className="mt-1.5 whitespace-pre-wrap leading-relaxed text-blue-900">
              &ldquo;{comentarioContralor}&rdquo;
            </p>
          </div>
        )}
      </div>
    </section>
  );
}