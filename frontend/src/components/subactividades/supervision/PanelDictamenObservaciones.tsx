'use client';

import { obtenerTerminologiaActividad } from '@/lib/terminologia-actividad';
import type {
  NuevaObservacionEditableUI,
  ObservacionArrastradaEditableUI,
  PanelDictamenObservacionesProps,
} from '@/types/subactividades-supervision-contratos';
import { AcordeonSolventadas } from './AcordeonSolventadas';

const MIN_CARACTERES_HALLAZGO = 5;

type EstadoArrastrada = ObservacionArrastradaEditableUI['estadoSolvencia'];
type EstadoNueva = NuevaObservacionEditableUI['estadoSolvencia'];

const OPCIONES_ARRASTRADA: ReadonlyArray<{
  valor: EstadoArrastrada;
  etiqueta: string;
  claseActiva: string;
}> = [
  { valor: 'NO_SOLVENTADA', etiqueta: 'No Solventada', claseActiva: 'bg-red-600 text-white shadow-xs' },
  {
    valor: 'PARCIALMENTE_SOLVENTADA',
    etiqueta: 'Parcial',
    claseActiva: 'bg-amber-500 text-white shadow-xs',
  },
  { valor: 'SOLVENTADA', etiqueta: 'Solventada', claseActiva: 'bg-emerald-600 text-white shadow-xs' },
];

const OPCIONES_NUEVA: ReadonlyArray<{
  valor: EstadoNueva;
  etiqueta: string;
  claseActiva: string;
}> = [
  { valor: 'NO_SOLVENTADA', etiqueta: 'No Solventada', claseActiva: 'bg-red-600 text-white shadow-xs' },
  {
    valor: 'PARCIALMENTE_SOLVENTADA',
    etiqueta: 'Parcial',
    claseActiva: 'bg-amber-500 text-white shadow-xs',
  },
];

export function PanelDictamenObservaciones({
  tipo,
  versionActual,
  siguienteNumeroSecuencia,
  resumen,
  solventadas,
  arrastradas,
  nuevas,
  comentarioDictamen,
  estaEnviando,
  puedeDevolver,
  errorValidacion,
  onReabrirSolventada,
  onCambiarEstadoArrastrada,
  onActualizarTextoArrastrada,
  onAgregarNueva,
  onCambiarEstadoNueva,
  onActualizarTextoNueva,
  onEliminarNueva,
  onChangeComentarioDictamen,
  onDevolver,
  onAutorizar,
}: PanelDictamenObservacionesProps) {
  const terminologia = obtenerTerminologiaActividad(tipo);
  const sinHallazgosEnPantalla = arrastradas.length === 0 && nuevas.length === 0;

  return (
    <section
      aria-labelledby="panel-dictamen-heading"
      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-6 py-5">
        <div>
          <h2 id="panel-dictamen-heading" className="text-lg font-bold text-slate-900">
            {terminologia.tituloPanelDictamen}
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">{terminologia.subtituloPanelDictamen}</p>
        </div>
        <span className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-indigo-700">
          Modo Dictamen
        </span>
      </div>

      <div className="space-y-6 p-6">
        {/* Barra de resumen en vivo + Botón añadir */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className="mr-1 uppercase tracking-wider text-slate-500">
              Resumen V{versionActual}:
            </span>
            <span className="rounded-md bg-emerald-100 px-2.5 py-1 text-emerald-800">
              {resumen.solventadas} Solventadas
            </span>
            <span className="rounded-md bg-amber-100 px-2.5 py-1 text-amber-800">
              {resumen.parcialmenteSolventadas} Parciales
            </span>
            <span className="rounded-md bg-red-100 px-2.5 py-1 text-red-700">
              {resumen.noSolventadas} No Solventadas
            </span>
          </div>

          <button
            type="button"
            disabled={estaEnviando}
            onClick={onAgregarNueva}
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-1.5 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4" />
            </svg>
            {terminologia.formatearBtnAnadir(siguienteNumeroSecuencia)}
          </button>
        </div>

        {/* Acordeón colapsable de hallazgos solventados previamente */}
        <AcordeonSolventadas
          tipo={tipo}
          items={solventadas}
          permiteReapertura
          onReabrir={onReabrirSolventada}
        />

        {/* Hallazgos arrastrados y nuevos */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
            <span className="text-xs font-bold uppercase tracking-widest text-slate-500">
              {terminologia.etiquetaGrupoActivas}
            </span>
            <span className="text-[11px] font-medium text-slate-400">
              {terminologia.textoReglaArrastradas}
            </span>
          </div>

          {sinHallazgosEnPantalla && (
            <div className="rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/50 px-6 py-8 text-center">
              <p className="text-sm font-semibold text-slate-700">
                No hay {terminologia.sustantivoPluralLower} pendientes en seguimiento.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Puedes autorizar la subactividad directamente o añadir una nueva{' '}
                {terminologia.sustantivoSingularLower} si encontraste hallazgos en las evidencias.
              </p>
            </div>
          )}

          {/* Hallazgos arrastrados (sin botón de eliminar por regla de trazabilidad) */}
          {arrastradas.map((item) => {
            const descripcionCorta = item.descripcion.trim().length < MIN_CARACTERES_HALLAZGO;
            return (
              <article
                key={item.id}
                className={`rounded-xl border p-4 transition-colors ${
                  item.fueReabierta
                    ? 'border-amber-200 bg-amber-50/40'
                    : 'border-slate-200 bg-slate-50/80'
                }`}
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-black text-slate-800 shadow-2xs">
                      {item.correlativoCorto}
                    </span>
                    <span className="rounded bg-slate-200/70 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                      Origen: V{item.versionOrigen}
                    </span>
                    <span
                      className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                        item.fueReabierta
                          ? 'border-amber-200 bg-amber-100 text-amber-800'
                          : 'border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      {item.estadoPrevioEtiqueta}
                    </span>
                  </div>

                  <div
                    role="group"
                    aria-label={`Estado de solvencia para ${item.correlativo}`}
                    className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5"
                  >
                    {OPCIONES_ARRASTRADA.map((opcion) => {
                      const activo = item.estadoSolvencia === opcion.valor;
                      return (
                        <button
                          key={opcion.valor}
                          type="button"
                          aria-pressed={activo}
                          disabled={estaEnviando}
                          onClick={() => onCambiarEstadoArrastrada(item.numeroSecuencia, opcion.valor)}
                          className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors disabled:opacity-50 ${
                            activo ? opcion.claseActiva : 'text-slate-500 hover:bg-slate-100'
                          }`}
                        >
                          {opcion.etiqueta}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <textarea
                  rows={2}
                  disabled={estaEnviando}
                  aria-label={`Descripción de ${item.correlativo}`}
                  value={item.descripcion}
                  onChange={(e) => onActualizarTextoArrastrada(item.numeroSecuencia, e.target.value)}
                  className={`w-full resize-y rounded-lg border bg-white p-3 text-sm text-slate-700 outline-none transition focus:ring-2 disabled:bg-slate-100 ${
                    descripcionCorta
                      ? 'border-amber-300 focus:border-amber-500 focus:ring-amber-200'
                      : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-100'
                  }`}
                />
                {descripcionCorta && (
                  <p className="mt-1 text-[11px] font-medium text-amber-700">
                    Mínimo {MIN_CARACTERES_HALLAZGO} caracteres para emitir el dictamen.
                  </p>
                )}
              </article>
            );
          })}

          {/* Hallazgos nuevos creados en esta versión (con botón eliminar) */}
          {nuevas.map((item) => {
            const descripcionCorta = item.descripcion.trim().length < MIN_CARACTERES_HALLAZGO;
            return (
              <article
                key={item.tempId}
                className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md border border-indigo-200 bg-white px-2.5 py-1 text-xs font-black text-indigo-800 shadow-2xs">
                      {item.correlativoCorto}
                    </span>
                    <span className="rounded bg-indigo-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                      Nueva en V{versionActual}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div
                      role="group"
                      aria-label={`Estado inicial para ${item.correlativo}`}
                      className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5"
                    >
                      {OPCIONES_NUEVA.map((opcion) => {
                        const activo = item.estadoSolvencia === opcion.valor;
                        return (
                          <button
                            key={opcion.valor}
                            type="button"
                            aria-pressed={activo}
                            disabled={estaEnviando}
                            onClick={() => onCambiarEstadoNueva(item.tempId, opcion.valor)}
                            className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors disabled:opacity-50 ${
                              activo ? opcion.claseActiva : 'text-slate-500 hover:bg-slate-100'
                            }`}
                          >
                            {opcion.etiqueta}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      disabled={estaEnviando}
                      onClick={() => onEliminarNueva(item.tempId)}
                      aria-label={`Eliminar ${item.correlativo}`}
                      className="rounded-lg border border-red-200 bg-white px-2.5 py-1 text-xs font-bold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                    >
                      Eliminar
                    </button>
                  </div>
                </div>

                <textarea
                  rows={2}
                  disabled={estaEnviando}
                  aria-label={`Descripción de ${item.correlativo}`}
                  value={item.descripcion}
                  placeholder={`Describe claramente la nueva ${terminologia.sustantivoSingularLower}...`}
                  onChange={(e) => onActualizarTextoNueva(item.tempId, e.target.value)}
                  className={`w-full resize-y rounded-lg border bg-white p-3 text-sm text-slate-700 outline-none transition focus:ring-2 disabled:bg-slate-100 ${
                    descripcionCorta
                      ? 'border-indigo-300 focus:border-indigo-500 focus:ring-indigo-100'
                      : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-100'
                  }`}
                />
                {descripcionCorta && (
                  <p className="mt-1 text-[11px] font-medium text-slate-500">
                    Ingresa al menos {MIN_CARACTERES_HALLAZGO} caracteres.
                  </p>
                )}
              </article>
            );
          })}
        </div>

        {/* Comentario general del dictamen */}
        <div>
          <label
            htmlFor="comentario-dictamen-jefa"
            className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500"
          >
            Comentario general del dictamen (Opcional)
          </label>
          <textarea
            id="comentario-dictamen-jefa"
            rows={3}
            disabled={estaEnviando}
            value={comentarioDictamen}
            onChange={(e) => onChangeComentarioDictamen(e.target.value)}
            placeholder="Agrega una nota general para el Contralor sobre esta revisión..."
            className="w-full resize-y rounded-xl border border-slate-300 bg-slate-50 p-3.5 text-sm text-slate-700 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100 disabled:opacity-60"
          />
        </div>

        {/* Error de validación */}
        {errorValidacion && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800"
          >
            {errorValidacion}
          </div>
        )}

        {/* Aviso preventivo si existen hallazgos sin solventar */}
        {resumen.abiertasTotales > 0 && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
            <svg
              className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M12 9v2m0 4h.01M10.29 3.86l-7.4 12.82A1.5 1.5 0 004.19 19h14.8a1.5 1.5 0 001.3-2.32l-7.4-12.82a1.5 1.5 0 00-2.6 0z"
              />
            </svg>
            <p className="leading-relaxed">
              Existen{' '}
              <strong>
                {resumen.abiertasTotales}{' '}
                {resumen.abiertasTotales === 1
                  ? terminologia.sustantivoSingularLower
                  : terminologia.sustantivoPluralLower}{' '}
                sin solventar por completo
              </strong>
              . Si seleccionas <strong>Autorizar y Concluir</strong>, se solicitará confirmar un{' '}
              <em>cierre con salvedades</em> con justificación institucional obligatoria.
            </p>
          </div>
        )}

        {/* Botonera de decisión */}
        <div className="flex flex-col items-stretch justify-between gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center">
          <button
            type="button"
            disabled={!puedeDevolver || estaEnviando}
            onClick={() => void onDevolver()}
            className="rounded-xl border border-red-200 bg-red-50 px-6 py-3 text-sm font-bold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {estaEnviando ? 'Registrando...' : terminologia.etiquetaBtnDevolver}
          </button>

          <button
            type="button"
            disabled={estaEnviando}
            onClick={() => void onAutorizar()}
            className="rounded-xl bg-emerald-600 px-7 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {estaEnviando ? 'Procesando...' : 'Autorizar y Concluir Subactividad'}
          </button>
        </div>
      </div>
    </section>
  );
}