'use client';

import { obtenerTerminologiaActividad } from '@/lib/terminologia-actividad';
import type {
  ObservacionSoloLecturaUI,
  VistaSoloLecturaSupervisionProps,
} from '@/types/subactividades-supervision-contratos';

export interface EvidenciaHistoricaSupervisionUI {
  id: string;
  nombre: string;
  pesoFormateado: string;
  fechaSubidaTexto: string;
  permitePrevisualizacion: boolean;
}

export interface SnapshotHistoricoSupervisionProps {
  tipo: VistaSoloLecturaSupervisionProps['tipo'];
  versionNumero: number;
  fechaEnvioTexto: string;
  fechaDictamenTexto: string | null;
  autorizadaConPendientes: boolean;
  comentarioContralor: string | null;
  comentarioDictamen: string | null;
  dictaminadoPorNombre: string | null;
  evidencias: EvidenciaHistoricaSupervisionUI[];
  observaciones: Array<{
    id: string;
    correlativo: string;
    texto: string;
    versionOrigen: number;
    versionSolventada: number | null;
    estadoSolvencia?: ObservacionSoloLecturaUI['estadoSolvencia'] | null;
  }>;
  onPrevisualizarEvidencia: (archivoId: string) => void | Promise<void>;
  onDescargarEvidencia: (archivoId: string) => void | Promise<void>;
}

const ETIQUETA_SOLVENCIA: Record<ObservacionSoloLecturaUI['estadoSolvencia'], string> = {
  NO_SOLVENTADA: 'No Solventada',
  PARCIALMENTE_SOLVENTADA: 'Parcialmente Solventada',
  SOLVENTADA: 'Solventada',
};

const CLASE_BADGE_SOLVENCIA: Record<ObservacionSoloLecturaUI['estadoSolvencia'], string> = {
  NO_SOLVENTADA: 'bg-red-100 text-red-700',
  PARCIALMENTE_SOLVENTADA: 'bg-amber-100 text-amber-800',
  SOLVENTADA: 'bg-emerald-100 text-emerald-800',
};

export function VistaHistoricaSupervision({
  tipo,
  versionNumero,
  fechaEnvioTexto,
  fechaDictamenTexto,
  autorizadaConPendientes,
  comentarioContralor,
  comentarioDictamen,
  dictaminadoPorNombre,
  evidencias,
  observaciones,
  onPrevisualizarEvidencia,
  onDescargarEvidencia,
}: SnapshotHistoricoSupervisionProps) {
  const terminologia = obtenerTerminologiaActividad(tipo);

  return (
    <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Snapshot Inmutable — Versión {versionNumero}
          </h2>
          <p className="mt-0.5 text-xs font-medium text-slate-500">
            Enviado el {fechaEnvioTexto}
            {fechaDictamenTexto ? ` • Dictaminado el ${fechaDictamenTexto}` : ''}
          </p>
        </div>

        {autorizadaConPendientes && (
          <span className="rounded-md border border-amber-200 bg-amber-100 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-amber-800">
            Con Salvedades
          </span>
        )}
      </div>

      {comentarioContralor && (
        <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-4 text-sm text-blue-950">
          <p className="text-xs font-bold uppercase tracking-wider text-blue-800">
            Comentario del Contralor
          </p>
          <p className="mt-1 whitespace-pre-wrap">{comentarioContralor}</p>
        </div>
      )}

      {comentarioDictamen && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-950">
          <p className="text-xs font-bold uppercase tracking-wider text-amber-800">
            Comentario de Jefatura{dictaminadoPorNombre ? ` (${dictaminadoPorNombre})` : ''}
          </p>
          <p className="mt-1 whitespace-pre-wrap">{comentarioDictamen}</p>
        </div>
      )}

      <div className="space-y-2.5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Evidencias ({evidencias.length})
        </h3>
        {evidencias.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 py-5 text-center text-sm italic text-slate-400">
            No se adjuntaron evidencias en esta versión.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {evidencias.map((ev) => (
              <li
                key={ev.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold text-slate-800">{ev.nombre}</p>
                  <p className="text-xs text-slate-500">
                    {ev.pesoFormateado} • Subido {ev.fechaSubidaTexto}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  {ev.permitePrevisualizacion && (
                    <button
                      type="button"
                      onClick={() => void onPrevisualizarEvidencia(ev.id)}
                      className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100"
                    >
                      Previsualizar
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void onDescargarEvidencia(ev.id)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
                  >
                    Descargar
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-2.5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          {terminologia.sustantivoPlural} registradas ({observaciones.length})
        </h3>
        {observaciones.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 py-5 text-center text-sm italic text-slate-400">
            No se registraron {terminologia.sustantivoPluralLower} en este dictamen.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {observaciones.map((obs) => (
              <li
                key={obs.id}
                className="rounded-xl border border-slate-200 bg-slate-50 p-4"
              >
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded border border-slate-200 bg-white px-2 py-0.5 text-xs font-bold text-slate-800">
                      {obs.correlativo}
                    </span>
                    <span className="text-xs text-slate-500">
                      Origen: V{obs.versionOrigen}
                      {obs.versionSolventada ? ` • Solventada en V${obs.versionSolventada}` : ''}
                    </span>
                  </div>
                  {obs.estadoSolvencia && (
                    <span
                      className={`rounded-md px-2.5 py-0.5 text-[10px] font-bold uppercase ${CLASE_BADGE_SOLVENCIA[obs.estadoSolvencia]}`}
                    >
                      {ETIQUETA_SOLVENCIA[obs.estadoSolvencia]}
                    </span>
                  )}
                </div>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                  {obs.texto}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}