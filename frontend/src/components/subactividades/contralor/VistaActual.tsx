'use client';

import BuzonArchivosEvidencia from '@/components/subactividades/contralor/BuzonArchivosEvidencia';
import type { ObservacionActivaUI, BuzonEvidenciasProps, UltimaResolucionUI} from '@/types/subactividades-contratos';

interface VistaActualProps {
  observaciones: ObservacionActivaUI[];
  buzon: BuzonEvidenciasProps;
  resolucion: UltimaResolucionUI | null;
}

const colorBadgeObs: Record<string, string> = {
  red: 'bg-red-100 text-red-700',
  amber: 'bg-amber-100 text-amber-700',
  emerald: 'bg-emerald-100 text-emerald-700',
  slate: 'bg-slate-100 text-slate-700',
};

type ColorBadgeSolvencia = NonNullable<ObservacionActivaUI['colorBadge']>;


const CLASE_BADGE_SOLVENCIA: Record<ColorBadgeSolvencia, string> = {
  red: 'bg-red-100 text-red-700 border-red-200',
  amber: 'bg-amber-100 text-amber-800 border-amber-200',
  emerald: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
};

function obtenerClaseBadge(colorBadge?: ObservacionActivaUI['colorBadge']): string {
  return CLASE_BADGE_SOLVENCIA[colorBadge ?? 'slate'] ?? CLASE_BADGE_SOLVENCIA.slate;
}

export default function VistaActual({ observaciones, buzon, resolucion }: VistaActualProps) {
  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-5 border-b border-slate-100 pb-4 text-lg font-bold text-slate-900">
          Observaciones de la versión actual
        </h2>

        {resolucion && (
          <div className="mb-5 border-b border-slate-100 pb-4">
            <h2 className="text-lg font-bold text-slate-900">
              Estado del dictamen: {resolucion.estadoDictamenTexto}
            </h2>
            {resolucion.fechaDictamenTexto && (
              <p className="mt-1 text-sm text-slate-500">
                Dictaminado el {resolucion.fechaDictamenTexto}
              </p>
            )}
            {resolucion.comentarioDictamen && (
              <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-950">
                <p className="text-xs font-bold uppercase tracking-wider text-amber-800">
                  Comentario de Jefatura
                  {resolucion.dictaminadoPorNombre ? ` · ${resolucion.dictaminadoPorNombre}` : ' · Sin autor'}
                </p>
                <p className="mt-1.5 whitespace-pre-wrap leading-relaxed">
                  {resolucion.comentarioDictamen}
                </p>
              </div>
            )}
          </div>
        )}

        {observaciones.length === 0 ? (
          <div className="rounded-xl border-2 border-dashed border-slate-100 py-8 text-center text-sm italic text-slate-400">
            No hay observaciones registradas para esta subactividad.
          </div>
        ) : (
          <ul className="space-y-4">
            {observaciones.map((obs) => (
              <li key={obs.id} className="rounded-xl border border-blue-100 bg-white p-5 shadow-sm">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                      <span className="rounded border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-black text-slate-800">
                        {obs.correlativo}
                      </span>
                      <span className="text-[11px] font-medium text-slate-500">
                        Origen: V{obs.versionOrigen}
                      </span>
                    </div>
                  <span
                    className={`rounded-md border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${obtenerClaseBadge(obs.colorBadge)}`}>
                    {obs.estadoSolvenciaEtiqueta ?? 'Sin estado'}
                  </span>
                </div>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                  {obs.descripcion}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <BuzonArchivosEvidencia {...buzon} />

      
    </div>
  );
}