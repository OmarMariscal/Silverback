'use client';

import { useEffect } from 'react';
import { obtenerTerminologiaActividad } from '@/lib/terminologia-actividad';
import type {
  HallazgoPendienteModalUI,
  ModalCierreSalvedadesProps,
} from '@/types/subactividades-supervision-contratos';

const BADGE_PENDIENTE: Record<HallazgoPendienteModalUI['estadoSolvencia'], { texto: string; clase: string }> = {
  NO_SOLVENTADA: { texto: 'No Solventada', clase: 'bg-red-100 text-red-700' },
  PARCIALMENTE_SOLVENTADA: { texto: 'Parcial', clase: 'bg-amber-100 text-amber-800' },
  SOLVENTADA: { texto: 'Solventada', clase: 'bg-emerald-100 text-emerald-800' },
};

export function ModalCierreSalvedades({
  estaAbierto,
  tipo,
  subActividadFolio,
  centroClave,
  versionNumero,
  pendientes,
  conteoPendientes,
  justificacion,
  minCaracteresJustificacion,
  estaConfirmando,
  errorEnvio,
  onChangeJustificacion,
  onCancelar,
  onConfirmar,
}: ModalCierreSalvedadesProps) {
  useEffect(() => {
    if (!estaAbierto) return;

    const manejarEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !estaConfirmando) {
        onCancelar();
      }
    };

    window.addEventListener('keydown', manejarEscape);
    return () => window.removeEventListener('keydown', manejarEscape);
  }, [estaAbierto, estaConfirmando, onCancelar]);

  if (!estaAbierto) return null;

  const terminologia = obtenerTerminologiaActividad(tipo);
  const longitudActual = justificacion.trim().length;
  const justificacionValida = longitudActual >= minCaracteresJustificacion;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-salvedades-titulo"
      onClick={() => {
        if (!estaConfirmando) onCancelar();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-amber-200 bg-white shadow-2xl"
      >
        {/* Cabecera de advertencia */}
        <div className="flex items-start justify-between gap-4 border-b border-amber-200 bg-amber-50 px-6 py-5">
          <div>
            <span className="mb-1.5 inline-block rounded bg-amber-200/80 px-2 py-0.5 text-[10px] font-black uppercase tracking-widest text-amber-900">
              Atención • Cierre con Salvedades
            </span>
            <h2 id="modal-salvedades-titulo" className="text-xl font-black text-slate-900">
              {terminologia.etiquetaConfirmacionSalvedadesTitulo}
            </h2>
            <p className="mt-1 text-sm text-amber-900/90">
              Estás por concluir la subactividad{' '}
              <strong>
                {subActividadFolio} ({centroClave})
              </strong>{' '}
              en la <strong>V{versionNumero}</strong> con{' '}
              <strong>{conteoPendientes.totales}</strong> hallazgo(s) abierto(s):{' '}
              {conteoPendientes.noSolventadas} no solventada(s) y{' '}
              {conteoPendientes.parcialmenteSolventadas} parcial(es).
            </p>
          </div>

          <button
            type="button"
            disabled={estaConfirmando}
            onClick={onCancelar}
            aria-label="Cerrar diálogo"
            className="rounded-lg p-1.5 text-amber-700 transition hover:bg-amber-100 disabled:opacity-50"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Cuerpo */}
        <div className="space-y-5 p-6">
          {pendientes.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-widest text-slate-500">
                Hallazgos que permanecerán abiertos ({pendientes.length})
              </p>
              <ul className="max-h-40 space-y-2 overflow-y-auto pr-1">
                {pendientes.map((item) => {
                  const badge = BADGE_PENDIENTE[item.estadoSolvencia];
                  return (
                    <li
                      key={`${item.numeroSecuencia}-${item.correlativoCorto}`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-amber-100 bg-amber-50/50 p-3 text-xs"
                    >
                      <span className="min-w-0 flex-1 truncate font-medium text-slate-700">
                        <strong className="font-bold text-slate-900">{item.correlativoCorto}:</strong>{' '}
                        {item.descripcion || 'Sin descripción'}
                      </span>
                      <span
                        className={`shrink-0 rounded px-2 py-0.5 text-[10px] font-bold uppercase ${badge.clase}`}
                      >
                        {badge.texto}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <label
                htmlFor="justificacion-salvedades-input"
                className="text-xs font-bold uppercase tracking-wider text-slate-600"
              >
                Justificación institucional obligatoria
              </label>
              <span
                className={`text-xs font-bold ${
                  justificacionValida ? 'text-emerald-600' : 'text-amber-700'
                }`}
              >
                {longitudActual} / {minCaracteresJustificacion} mín.
              </span>
            </div>

            <textarea
              id="justificacion-salvedades-input"
              rows={4}
              autoFocus
              disabled={estaConfirmando}
              value={justificacion}
              onChange={(e) => onChangeJustificacion(e.target.value)}
              placeholder="Explica el motivo institucional por el cual se autoriza y concluye esta subactividad con hallazgos pendientes..."
              className="w-full resize-none rounded-xl border border-slate-300 bg-white p-3.5 text-sm text-slate-800 outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-200 disabled:bg-slate-50"
            />
          </div>

          {errorEnvio && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800"
            >
              {errorEnvio}
            </div>
          )}
        </div>

        {/* Acciones */}
        <div className="flex flex-col-reverse items-stretch justify-end gap-3 border-t border-slate-100 bg-slate-50/70 px-6 py-4 sm:flex-row sm:items-center">
          <button
            type="button"
            disabled={estaConfirmando}
            onClick={onCancelar}
            className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
          >
            Cancelar
          </button>

          <button
            type="button"
            disabled={!justificacionValida || estaConfirmando}
            onClick={() => void onConfirmar()}
            className="rounded-xl bg-amber-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {estaConfirmando ? 'Confirmando cierre...' : 'Confirmar Cierre con Salvedades'}
          </button>
        </div>
      </div>
    </div>
  );
}