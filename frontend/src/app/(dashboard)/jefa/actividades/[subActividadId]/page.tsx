// frontend/src/app/(dashboard)/jefa/actividades/[subActividadId]/page.tsx
// Página contenedora de Supervisión y Dictamen de Subactividad (Rol JEFA — US_04, US_05, US_06).
// Conecta useSupervisionSubactividad con las secciones visuales usando exclusivamente contratos camelCase.
// Nota SDD: Cuando FE-UI-01..03 sean fusionados en src/components/supervision/, cada bloque marcado
// con TODO(FE-UI-*) se reemplaza directamente por su componente presentacional pasando exactamente las mismas props.

'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import BtnReintentar from '@/components/ui/BtnReintentar';
import EstadoCarga from '@/components/ui/EstadoCarga';
import { useSupervisionSubactividad } from '@/hooks/use-supervision-subactividad';
import { formatearFechaHoraLatam } from '@/lib/date-formatter';
import { obtenerTerminologiaActividad } from '@/lib/terminologia-actividad';
import type {
  EstadoSolvenciaEvaluacionApi,
  EstadoSolvenciaNuevaApi,
} from '@/types/subactividades-supervision-api';

const ETIQUETA_SOLVENCIA: Record<EstadoSolvenciaEvaluacionApi, string> = {
  NO_SOLVENTADA: 'No Solventada',
  PARCIALMENTE_SOLVENTADA: 'Parcialmente Solventada',
  SOLVENTADA: 'Solventada',
};

const CLASE_BADGE_SOLVENCIA: Record<EstadoSolvenciaEvaluacionApi, string> = {
  NO_SOLVENTADA: 'bg-red-100 text-red-700',
  PARCIALMENTE_SOLVENTADA: 'bg-amber-100 text-amber-800',
  SOLVENTADA: 'bg-emerald-100 text-emerald-800',
};

const CLASE_BANNER_SOLO_LECTURA: Record<
  'emerald' | 'red' | 'purple' | 'slate' | 'amber',
  string
> = {
  emerald: 'bg-emerald-50 border-emerald-200 text-emerald-900',
  red: 'bg-red-50 border-red-200 text-red-900',
  purple: 'bg-purple-50 border-purple-200 text-purple-900',
  slate: 'bg-slate-100 border-slate-200 text-slate-800',
  amber: 'bg-amber-50 border-amber-200 text-amber-900',
};

const CLASE_PUNTO_HISTORIAL: Record<'blue' | 'emerald' | 'red' | 'slate', string> = {
  blue: 'bg-blue-500',
  emerald: 'bg-emerald-500',
  red: 'bg-red-500',
  slate: 'bg-slate-300',
};

export default function SupervisionSubactividadJefaPage() {
  const { subActividadId } = useParams<{ subActividadId: string }>();
  const router = useRouter();

  const {
    viewModel,
    versionHistoricaDetalle,
    estaCargandoVersionHistorica,
    recargar,
    limpiarAvisoGlobal,
    abrirEvidenciaHistorica,
  } = useSupervisionSubactividad(subActividadId);

  if (viewModel.estaCargando && !viewModel.cabecera) {
    return (
      <EstadoCarga
        variante="spinner"
        mensaje="Cargando vista de supervisión de la subactividad..."
      />
    );
  }

  if (viewModel.esAccesoDenegado) {
    return (
      <div
        className="mx-auto max-w-2xl rounded-2xl border border-amber-200 bg-amber-50 p-8 text-amber-950 shadow-sm"
        role="alert"
      >
        <p className="text-xs font-black uppercase tracking-widest text-amber-800">
          Acceso Restringido (403)
        </p>
        <h1 className="mt-2 text-xl font-black text-slate-900">
          Subactividad fuera de tu jurisdicción
        </h1>
        <p className="mt-2 text-sm text-amber-900">
          {viewModel.errorCarga ||
            'No cuentas con permisos o jurisdicción sobre el Centro Universitario de esta subactividad.'}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => router.push('/jefa/actividades')}
            className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-indigo-700"
          >
            Volver al Directorio de Actividades
          </button>
        </div>
      </div>
    );
  }

  if (viewModel.errorCarga || !viewModel.cabecera) {
    return (
      <BtnReintentar
        mensajePrincipal="No fue posible cargar la supervisión de la subactividad."
        mensajeSecundario={
          viewModel.errorCarga ||
          'Verifica tu conexión con el servidor o el Mock Server (Prism).'
        }
        onClickReintentar={() => {
          void recargar();
        }}
      />
    );
  }

  const {
    cabecera,
    informacionPlantel,
    panelEvidencias,
    panelDictamen,
    vistaSoloLectura,
    modalSalvedades,
    historial,
    mensajeAvisoGlobal,
  } = viewModel;

  const terminologia = obtenerTerminologiaActividad(cabecera.tipo);
  const justificacionValida =
    modalSalvedades.justificacion.trim().length >=
    modalSalvedades.minCaracteresJustificacion;

  return (
    <div className="mx-auto max-w-[1600px] space-y-6">
      {/* Aviso global (200 OK, 409 concurrencia, 403 evidencias) */}
      {mensajeAvisoGlobal && (
        <div
          role="status"
          className="flex items-center justify-between gap-4 rounded-xl border border-indigo-200 bg-indigo-50 px-5 py-3.5 text-sm font-semibold text-indigo-900 shadow-sm"
        >
          <span>{mensajeAvisoGlobal}</span>
          <button
            type="button"
            onClick={limpiarAvisoGlobal}
            className="rounded-lg border border-indigo-200 bg-white px-3 py-1 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
          >
            Cerrar
          </button>
        </div>
      )}

      {/* Banner de versión histórica seleccionada */}
      {historial.estaEnVersionHistorica && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-5 py-3.5 text-sm text-amber-950">
          <span className="font-bold">
            Estás visualizando un registro histórico inmutable en modo solo lectura.
          </span>
          <button
            type="button"
            onClick={() => historial.onVolverAVersionActual?.()}
            className="rounded-lg bg-amber-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-amber-700"
          >
            Volver a la versión actual
          </button>
        </div>
      )}

      {/* TODO(FE-UI-01): Reemplazar por <CabeceraSupervision {...cabecera} /> */}
      <header className="border-b border-slate-200 pb-6">
        <nav
          aria-label="Ruta de navegación"
          className="mb-3 flex flex-wrap items-center gap-2 text-sm font-medium text-slate-500"
        >
          {cabecera.breadcrumbs.map((crumb, index) => (
            <span key={crumb.etiqueta} className="inline-flex items-center gap-2">
              {index > 0 && <span className="text-slate-300">/</span>}
              {crumb.esActual || !crumb.href ? (
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-800">
                  {crumb.etiqueta}
                </span>
              ) : (
                <Link href={crumb.href} className="hover:text-indigo-600">
                  {crumb.etiqueta}
                </Link>
              )}
            </span>
          ))}
        </nav>

        <h1 className="mb-4 text-3xl font-black tracking-tight text-slate-800">
          {cabecera.titulo}
        </h1>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="rounded-lg border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-bold uppercase tracking-widest text-slate-600">
            Folio {cabecera.folio}
          </span>
          <span
            className={`rounded-lg border px-3 py-1.5 text-xs font-bold uppercase tracking-widest ${cabecera.claseBadgeTipo}`}
          >
            {cabecera.tipoEtiqueta}
          </span>
          <span className="rounded-lg border border-indigo-100 bg-indigo-50 px-3 py-1.5 text-xs font-bold uppercase tracking-widest text-indigo-700">
            {cabecera.centroClave}
          </span>
          <span className="rounded-lg border border-blue-100 bg-blue-50 px-3 py-1.5 text-xs font-bold uppercase tracking-widest text-blue-700">
            {cabecera.versionTexto}
          </span>
          <span
            className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-bold ${
              cabecera.esAlertaSemaforo
                ? 'border-amber-200 bg-amber-50 text-amber-700'
                : 'border-emerald-200 bg-emerald-50 text-emerald-700'
            }`}
          >
            {cabecera.permiteDictamen
              ? `Pendiente de Dictamen • ${cabecera.etiquetaSemaforo}`
              : cabecera.etiquetaSemaforo}
          </span>
          {cabecera.esRezago && (
            <span className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold uppercase text-red-700">
              Rezago
            </span>
          )}
        </div>
      </header>

      {/* Grid principal 2/3 - 1/3 */}
      <div className="grid grid-cols-1 gap-8 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          {/* Modo Inspección de Versión Histórica */}
          {historial.estaEnVersionHistorica ? (
            estaCargandoVersionHistorica || !versionHistoricaDetalle ? (
              <EstadoCarga
                variante="spinner"
                mensaje="Cargando snapshot inmutable de la versión histórica..."
              />
            ) : (
              <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                  <div>
                    <h2 className="text-lg font-bold text-slate-800">
                      Snapshot Inmutable — Versión{' '}
                      {versionHistoricaDetalle.version_visualizada}
                    </h2>
                    <p className="text-xs text-slate-500">
                      Enviado el{' '}
                      {formatearFechaHoraLatam(
                        versionHistoricaDetalle.fecha_envio_contralor,
                      )}
                      {versionHistoricaDetalle.fecha_dictamen
                        ? ` • Dictaminado el ${formatearFechaHoraLatam(versionHistoricaDetalle.fecha_dictamen)}`
                        : ''}
                    </p>
                  </div>
                  {versionHistoricaDetalle.autorizada_con_pendientes && (
                    <span className="rounded-md border border-amber-200 bg-amber-100 px-2.5 py-1 text-xs font-bold uppercase text-amber-800">
                      Con Salvedades
                    </span>
                  )}
                </div>

                {versionHistoricaDetalle.mensaje_envio && (
                  <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-4 text-sm text-blue-900">
                    <strong>Comentario del Contralor:</strong>{' '}
                    {versionHistoricaDetalle.mensaje_envio}
                  </div>
                )}

                {versionHistoricaDetalle.comentario_dictamen && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-950">
                    <strong>
                      Comentario de Jefatura
                      {versionHistoricaDetalle.dictaminado_por
                        ? ` (${versionHistoricaDetalle.dictaminado_por.nombre_completo})`
                        : ''}
                      :
                    </strong>{' '}
                    {versionHistoricaDetalle.comentario_dictamen}
                  </div>
                )}

                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Evidencias ({versionHistoricaDetalle.evidencias.length})
                  </h3>
                  {versionHistoricaDetalle.evidencias.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm"
                    >
                      <div>
                        <p className="font-bold text-slate-700">{ev.nombre}</p>
                        <p className="text-xs text-slate-400">
                          {ev.peso_formateado} • Subido{' '}
                          {formatearFechaHoraLatam(ev.fecha_subida)}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        {ev.permite_previsualizacion && (
                          <button
                            type="button"
                            onClick={() => void abrirEvidenciaHistorica(ev.id, 'inline')}
                            className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
                          >
                            Previsualizar
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            void abrirEvidenciaHistorica(ev.id, 'attachment')
                          }
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                          Descargar
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    {terminologia.sustantivoPlural} registradas (
                    {versionHistoricaDetalle.observaciones.length})
                  </h3>
                  {versionHistoricaDetalle.observaciones.map((obs) => (
                    <div
                      key={obs.id}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-4"
                    >
                      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="rounded border border-slate-200 bg-white px-2 py-0.5 text-xs font-bold text-slate-800">
                            {obs.correlativo ||
                              terminologia.formatearCorrelativo(obs.numero)}
                          </span>
                          <span className="text-xs text-slate-500">
                            Origen: V{obs.version_origen}
                            {obs.version_solventada
                              ? ` • Solventada en V${obs.version_solventada}`
                              : ''}
                          </span>
                        </div>
                        {obs.estado_solvencia && (
                          <span
                            className={`rounded-md px-2.5 py-0.5 text-[10px] font-bold uppercase ${CLASE_BADGE_SOLVENCIA[obs.estado_solvencia]}`}
                          >
                            {ETIQUETA_SOLVENCIA[obs.estado_solvencia]}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-slate-700">{obs.texto}</p>
                    </div>
                  ))}
                </div>
              </section>
            )
          ) : (
            <>
              {/* TODO(FE-UI-01): Reemplazar por <PanelEvidenciasSupervision {...panelEvidencias} /> */}
              {panelEvidencias && (
                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/50 px-6 py-5">
                    <div>
                      <h2 className="text-lg font-bold text-slate-800">
                        Evidencias Recibidas para Revisión
                      </h2>
                      <p className="mt-0.5 text-sm text-slate-500">
                        Documentos remitidos por el Contralor en la Versión{' '}
                        {panelEvidencias.versionNumero} el{' '}
                        {panelEvidencias.fechaEnvioTexto}.
                      </p>
                    </div>
                    <span className="rounded-md border border-indigo-100 bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700">
                      {panelEvidencias.totalArchivosTexto}
                    </span>
                  </div>

                  <div className="space-y-4 p-6">
                    <div className="space-y-3">
                      {panelEvidencias.evidencias.map((ev) => (
                        <div
                          key={ev.id}
                          className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4 sm:flex-row sm:items-center"
                        >
                          <div>
                            <p className="text-sm font-bold text-slate-700">
                              {ev.nombreOriginal}
                            </p>
                            <p className="text-xs font-medium text-slate-400">
                              {ev.pesoFormateado} • {ev.etiquetaFormato} •{' '}
                              {ev.fechaSubidaTexto}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            {ev.permitePrevisualizacion && (
                              <button
                                type="button"
                                disabled={ev.estaCargandoPreview}
                                onClick={() => void panelEvidencias.onPrevisualizar(ev.id)}
                                className="rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100 disabled:opacity-60"
                              >
                                {ev.estaCargandoPreview
                                  ? 'Abriendo...'
                                  : 'Previsualizar'}
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={ev.estaDescargando}
                              onClick={() => void panelEvidencias.onDescargar(ev.id)}
                              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                            >
                              {ev.estaDescargando ? 'Descargando...' : 'Descargar'}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    {panelEvidencias.comentarioContralor && (
                      <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-4 text-sm text-blue-900">
                        <strong className="font-bold">
                          Comentario del Contralor (V{panelEvidencias.versionNumero}):
                        </strong>
                        <p className="mt-1 text-blue-800">
                          &ldquo;{panelEvidencias.comentarioContralor}&rdquo;
                        </p>
                      </div>
                    )}
                  </div>
                </section>
              )}

              {/* TODO(FE-UI-02): Reemplazar por <PanelDictamenObservaciones {...panelDictamen} /> */}
              {panelDictamen && (
                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/50 px-6 py-5">
                    <div>
                      <h2 className="text-lg font-bold text-slate-800">
                        {terminologia.tituloPanelDictamen}
                      </h2>
                      <p className="mt-0.5 text-sm text-slate-500">
                        {terminologia.subtituloPanelDictamen}
                      </p>
                    </div>
                    <span className="rounded-md border border-indigo-100 bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700">
                      Modo Dictamen
                    </span>
                  </div>

                  <div className="space-y-6 p-6">
                    {/* Barra de resumen en vivo */}
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50 p-3.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                        <span className="mr-1 uppercase tracking-wider text-slate-500">
                          Resumen V{panelDictamen.versionActual}:
                        </span>
                        <span className="rounded-md bg-emerald-100 px-2.5 py-1 text-emerald-800">
                          {panelDictamen.resumen.solventadas} Solventadas
                        </span>
                        <span className="rounded-md bg-amber-100 px-2.5 py-1 text-amber-800">
                          {panelDictamen.resumen.parcialmenteSolventadas} Parciales
                        </span>
                        <span className="rounded-md bg-red-100 px-2.5 py-1 text-red-700">
                          {panelDictamen.resumen.noSolventadas} No Solventadas
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={panelDictamen.onAgregarNueva}
                        className="rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
                      >
                        + {terminologia.formatearBtnAnadir(panelDictamen.siguienteNumeroSecuencia)}
                      </button>
                    </div>

                    {/* TODO(FE-UI-02): Reemplazar por <AcordeonSolventadas ... /> */}
                    {panelDictamen.solventadas.length > 0 && (
                      <details className="overflow-hidden rounded-xl border border-emerald-200/80 bg-emerald-50/40">
                        <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 hover:bg-emerald-50/80">
                          <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                            {terminologia.formatearHeaderSolventadasJefa(
                              panelDictamen.solventadas.length,
                            )}
                          </span>
                          <span className="text-[11px] font-medium text-emerald-700">
                            Click para ver o reabrir en caso de regresión
                          </span>
                        </summary>
                        <div className="space-y-3 border-t border-emerald-100 bg-white/70 p-4">
                          {panelDictamen.solventadas.map((item) => (
                            <div
                              key={item.id}
                              className="rounded-xl border border-emerald-200 bg-white p-4"
                            >
                              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-black text-emerald-800">
                                    {item.correlativoCorto}
                                  </span>
                                  {item.versionSolventada && (
                                    <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700">
                                      Solventada en V{item.versionSolventada}
                                    </span>
                                  )}
                                  <span className="text-[11px] font-medium text-slate-400">
                                    Origen: V{item.versionOrigen}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    panelDictamen.onReabrirSolventada(
                                      item.numeroSecuencia,
                                    )
                                  }
                                  className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700 hover:bg-amber-100"
                                >
                                  Reabrir por regresión
                                </button>
                              </div>
                              <p className="text-sm text-slate-600">
                                {item.descripcion}
                              </p>
                            </div>
                          ))}
                        </div>
                      </details>
                    )}

                    {/* Hallazgos arrastrados (sin botón eliminar) + Nuevos (con botón eliminar) */}
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center justify-between border-b border-slate-100 pb-1">
                        <span className="text-xs font-bold uppercase tracking-widest text-slate-400">
                          {terminologia.etiquetaGrupoActivas}
                        </span>
                        <span className="text-[11px] font-medium text-slate-400">
                          {terminologia.textoReglaArrastradas}
                        </span>
                      </div>

                      {panelDictamen.arrastradas.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-xl border border-slate-200 bg-slate-50 p-4"
                        >
                          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-black text-slate-800 shadow-sm">
                                {item.correlativoCorto}
                              </span>
                              <span className="rounded bg-slate-200/70 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600">
                                Origen: V{item.versionOrigen}
                              </span>
                              <span className="rounded border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600">
                                {item.estadoPrevioEtiqueta}
                              </span>
                            </div>

                            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
                              {(
                                [
                                  'NO_SOLVENTADA',
                                  'PARCIALMENTE_SOLVENTADA',
                                  'SOLVENTADA',
                                ] as EstadoSolvenciaEvaluacionApi[]
                              ).map((estadoOpcion) => {
                                const activo = item.estadoSolvencia === estadoOpcion;
                                const etiqueta =
                                  estadoOpcion === 'NO_SOLVENTADA'
                                    ? 'No Solventada'
                                    : estadoOpcion === 'PARCIALMENTE_SOLVENTADA'
                                      ? 'Parcial'
                                      : 'Solventada';
                                return (
                                  <button
                                    key={estadoOpcion}
                                    type="button"
                                    onClick={() =>
                                      panelDictamen.onCambiarEstadoArrastrada(
                                        item.numeroSecuencia,
                                        estadoOpcion,
                                      )
                                    }
                                    className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors ${
                                      activo
                                        ? estadoOpcion === 'NO_SOLVENTADA'
                                          ? 'bg-red-600 text-white'
                                          : estadoOpcion === 'PARCIALMENTE_SOLVENTADA'
                                            ? 'bg-amber-500 text-white'
                                            : 'bg-emerald-600 text-white'
                                        : 'text-slate-500 hover:bg-slate-100'
                                    }`}
                                  >
                                    {etiqueta}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <textarea
                            rows={2}
                            value={item.descripcion}
                            onChange={(e) =>
                              panelDictamen.onActualizarTextoArrastrada(
                                item.numeroSecuencia,
                                e.target.value,
                              )
                            }
                            className="w-full resize-none rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-700 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"
                          />
                        </div>
                      ))}

                      {panelDictamen.nuevas.map((item) => (
                        <div
                          key={item.tempId}
                          className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4"
                        >
                          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-md border border-indigo-200 bg-white px-2.5 py-1 text-xs font-black text-indigo-800 shadow-sm">
                                {item.correlativoCorto}
                              </span>
                              <span className="rounded bg-indigo-100 px-2 py-0.5 text-[10px] font-bold uppercase text-indigo-700">
                                Nueva en V{panelDictamen.versionActual}
                              </span>
                            </div>

                            <div className="flex items-center gap-2">
                              <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
                                {(
                                  [
                                    'NO_SOLVENTADA',
                                    'PARCIALMENTE_SOLVENTADA',
                                  ] as EstadoSolvenciaNuevaApi[]
                                ).map((estadoOpcion) => {
                                  const activo =
                                    item.estadoSolvencia === estadoOpcion;
                                  const etiqueta =
                                    estadoOpcion === 'NO_SOLVENTADA'
                                      ? 'No Solventada'
                                      : 'Parcial';
                                  return (
                                    <button
                                      key={estadoOpcion}
                                      type="button"
                                      onClick={() =>
                                        panelDictamen.onCambiarEstadoNueva(
                                          item.tempId,
                                          estadoOpcion,
                                        )
                                      }
                                      className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors ${
                                        activo
                                          ? estadoOpcion === 'NO_SOLVENTADA'
                                            ? 'bg-red-600 text-white'
                                            : 'bg-amber-500 text-white'
                                          : 'text-slate-500 hover:bg-slate-100'
                                      }`}
                                    >
                                      {etiqueta}
                                    </button>
                                  );
                                })}
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  panelDictamen.onEliminarNueva(item.tempId)
                                }
                                className="rounded-lg border border-red-200 bg-white px-2.5 py-1 text-xs font-bold text-red-600 hover:bg-red-50"
                              >
                                Eliminar
                              </button>
                            </div>
                          </div>

                          <textarea
                            rows={2}
                            value={item.descripcion}
                            placeholder={`Describe claramente la nueva ${terminologia.sustantivoSingularLower}...`}
                            onChange={(e) =>
                              panelDictamen.onActualizarTextoNueva(
                                item.tempId,
                                e.target.value,
                              )
                            }
                            className="w-full resize-none rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-700 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"
                          />
                        </div>
                      ))}
                    </div>

                    {/* Comentario general del dictamen */}
                    <div>
                      <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">
                        Comentario general del dictamen (Opcional)
                      </label>
                      <textarea
                        rows={2}
                        value={panelDictamen.comentarioDictamen}
                        onChange={(e) =>
                          panelDictamen.onChangeComentarioDictamen(e.target.value)
                        }
                        placeholder="Agrega una nota general para el Contralor sobre esta revisión..."
                        className="w-full resize-none rounded-xl border border-slate-300 bg-slate-50 p-3.5 text-sm text-slate-700 outline-none focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>

                    {/* Error de validación */}
                    {panelDictamen.errorValidacion && (
                      <div
                        role="alert"
                        className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs font-semibold text-red-800"
                      >
                        {panelDictamen.errorValidacion}
                      </div>
                    )}

                    {/* Aviso contextual si hay hallazgos abiertos */}
                    {panelDictamen.resumen.abiertasTotales > 0 && (
                      <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                        Hay{' '}
                        <strong>
                          {panelDictamen.resumen.abiertasTotales}{' '}
                          {panelDictamen.resumen.abiertasTotales === 1
                            ? terminologia.sustantivoSingularLower
                            : terminologia.sustantivoPluralLower}{' '}
                          sin solventar completamente
                        </strong>
                        . Si eliges <strong>Autorizar y Concluir</strong>, el
                        sistema te pedirá confirmar un <em>cierre con salvedades</em>{' '}
                        y redactar una justificación obligatoria.
                      </div>
                    )}

                    {/* Botones de decisión */}
                    <div className="flex flex-col items-center justify-between gap-4 border-t border-slate-100 pt-4 sm:flex-row">
                      <button
                        type="button"
                        disabled={!panelDictamen.puedeDevolver}
                        onClick={() => void panelDictamen.onDevolver()}
                        className="w-full rounded-xl border border-red-200 bg-red-50 px-6 py-3 text-sm font-bold text-red-600 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                      >
                        {panelDictamen.estaEnviando
                          ? 'Registrando...'
                          : terminologia.etiquetaBtnDevolver}
                      </button>

                      <button
                        type="button"
                        disabled={panelDictamen.estaEnviando}
                        onClick={() => void panelDictamen.onAutorizar()}
                        className="w-full rounded-xl bg-emerald-600 px-7 py-3 text-sm font-bold text-white shadow-md transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                      >
                        {panelDictamen.estaEnviando
                          ? 'Procesando...'
                          : 'Autorizar y Concluir Subactividad'}
                      </button>
                    </div>
                  </div>
                </section>
              )}

              {/* TODO(FE-UI-03): Reemplazar por <VistaSoloLecturaSupervision {...vistaSoloLectura} /> */}
              {vistaSoloLectura && (
                <section className="space-y-5">
                  <div
                    className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-5 ${CLASE_BANNER_SOLO_LECTURA[vistaSoloLectura.colorBanner]}`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-black">
                          {vistaSoloLectura.etiquetaBanner}
                        </h2>
                        {vistaSoloLectura.autorizadaConPendientes && (
                          <span className="rounded-md border border-amber-200 bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-amber-800">
                            Con Salvedades ({vistaSoloLectura.cantidadPendientesAlCierre}{' '}
                            pendiente
                            {vistaSoloLectura.cantidadPendientesAlCierre === 1
                              ? ''
                              : 's'}
                            )
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-sm">{vistaSoloLectura.subtituloBanner}</p>
                    </div>
                    <span className="rounded-lg border border-current/20 bg-white/80 px-3 py-1.5 text-xs font-bold uppercase tracking-widest">
                      Solo Lectura
                    </span>
                  </div>

                  {(vistaSoloLectura.comentarioDictamen ||
                    vistaSoloLectura.observaciones.length > 0) && (
                    <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                      <h3 className="text-lg font-bold text-slate-800">
                        Dictamen Registrado
                        {vistaSoloLectura.versionNumero
                          ? ` (V${vistaSoloLectura.versionNumero})`
                          : ''}
                      </h3>

                      {vistaSoloLectura.comentarioDictamen && (
                        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-950">
                          <p className="mb-1 text-xs font-bold uppercase tracking-wider text-amber-800">
                            Justificación de Jefatura
                            {vistaSoloLectura.dictaminadoPorNombre
                              ? ` (${vistaSoloLectura.dictaminadoPorNombre})`
                              : ''}
                            :
                          </p>
                          <p>&ldquo;{vistaSoloLectura.comentarioDictamen}&rdquo;</p>
                        </div>
                      )}

                      {vistaSoloLectura.observaciones.length > 0 && (
                        <ul className="space-y-3">
                          {vistaSoloLectura.observaciones.map((obs) => (
                            <li
                              key={obs.id}
                              className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50 p-4"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span className="rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-black text-slate-700">
                                    {obs.correlativoCorto}
                                  </span>
                                  <span className="text-[11px] font-medium text-slate-500">
                                    Origen: V{obs.versionOrigen}
                                    {obs.versionSolventada
                                      ? ` • Solventada en V${obs.versionSolventada}`
                                      : ''}
                                  </span>
                                </div>
                                <span
                                  className={`rounded-md px-2.5 py-1 text-[10px] font-bold uppercase ${CLASE_BADGE_SOLVENCIA[obs.estadoSolvencia]}`}
                                >
                                  {ETIQUETA_SOLVENCIA[obs.estadoSolvencia]}
                                </span>
                              </div>
                              <p className="text-sm text-slate-600">
                                {obs.descripcion}
                              </p>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </section>
              )}
            </>
          )}
        </div>

        {/* Columna Derecha (Información del Plantel + Historial) */}
        <aside className="space-y-6">
          {informacionPlantel && (
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="mb-4 text-xs font-bold uppercase tracking-widest text-slate-400">
                Información del Plantel
              </h2>
              <dl className="space-y-4 text-sm">
                <div className="border-b border-slate-100 pb-3">
                  <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">
                    Centro Universitario
                  </dt>
                  <dd className="mt-1 font-bold text-slate-800">
                    {informacionPlantel.centroClave} ({informacionPlantel.centroNombre})
                  </dd>
                </div>
                <div className="border-b border-slate-100 pb-3">
                  <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">
                    Contralor Responsable
                  </dt>
                  <dd className="mt-1 font-bold text-slate-800">
                    {informacionPlantel.contralorNombre}
                  </dd>
                </div>
                <div className="border-b border-slate-100 pb-3">
                  <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">
                    Periodo Asignado
                  </dt>
                  <dd className="mt-1 font-bold text-slate-800">
                    {informacionPlantel.periodoAsignadoTexto}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">
                    Cierre Global POA
                  </dt>
                  <dd className="mt-1 font-bold text-slate-800">
                    {informacionPlantel.cierreGlobalPoaTexto}
                  </dd>
                </div>
              </dl>
            </section>
          )}

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-6 text-xs font-bold uppercase tracking-widest text-slate-400">
              Historial de Revisiones
            </h2>

            {historial.nodos.length === 0 ? (
              <p className="text-sm text-slate-500">
                Aún no existen entregas registradas para esta subactividad.
              </p>
            ) : (
              <div className="relative ml-2 space-y-6 border-l-2 border-slate-100">
                {historial.nodos.map((nodo) => (
                  <div key={nodo.idVersion} className="relative pl-6">
                    <div
                      className={`absolute -left-[9px] top-1 h-3.5 w-3.5 rounded-full ring-4 ring-white ${CLASE_PUNTO_HISTORIAL[nodo.colorPunto]}`}
                    />
                    <p className="text-sm font-bold leading-tight text-slate-800">
                      {nodo.tituloEvento}
                    </p>
                    <p className="mt-1 text-xs font-medium text-slate-500">
                      {nodo.fechaTexto}
                    </p>
                    {nodo.etiquetaSecundaria && (
                      <span className="mt-2 inline-block rounded bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700">
                        {nodo.etiquetaSecundaria}
                      </span>
                    )}
                    {!nodo.esVersionActual && (
                      <div className="mt-2">
                        <button
                          type="button"
                          onClick={() => nodo.onSeleccionarVersion(nodo.idVersion)}
                          className="text-xs font-bold text-indigo-600 hover:text-indigo-800"
                        >
                          Ver dictamen inmutable (V{nodo.numeroVersion}) ↗
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </aside>
      </div>

      {/* TODO(FE-UI-03): Reemplazar por <ModalCierreSalvedades {...modalSalvedades} /> */}
      {modalSalvedades.estaAbierto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-salvedades-titulo"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-amber-200 bg-white shadow-2xl">
            <div className="border-b border-amber-200 bg-amber-50 px-6 py-5">
              <span className="mb-1 inline-block rounded bg-amber-200/80 px-2 py-0.5 text-[10px] font-black uppercase tracking-widest text-amber-900">
                Atención • Cierre con Salvedades
              </span>
              <h2
                id="modal-salvedades-titulo"
                className="text-xl font-black text-slate-800"
              >
                {terminologia.etiquetaConfirmacionSalvedadesTitulo}
              </h2>
              <p className="mt-1 text-sm text-amber-900/80">
                Estás a punto de dar por <strong>CONCLUIDA</strong> la
                subactividad{' '}
                <strong>
                  {modalSalvedades.subActividadFolio} ({modalSalvedades.centroClave})
                </strong>{' '}
                con {modalSalvedades.conteoPendientes.totales} hallazgo(s)
                pendiente(s).
              </p>
            </div>

            <div className="space-y-5 p-6">
              {modalSalvedades.pendientes.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-bold uppercase tracking-widest text-slate-400">
                    Hallazgos que permanecerán abiertos (
                    {modalSalvedades.pendientes.length})
                  </p>
                  <ul className="max-h-40 space-y-2 overflow-y-auto pr-1">
                    {modalSalvedades.pendientes.map((item) => (
                      <li
                        key={`${item.numeroSecuencia}-${item.correlativoCorto}`}
                        className="flex items-center justify-between gap-3 rounded-xl border border-amber-100 bg-amber-50/50 p-3 text-xs"
                      >
                        <span className="truncate font-semibold text-slate-700">
                          <strong className="text-slate-900">
                            {item.correlativoCorto}:
                          </strong>{' '}
                          {item.descripcion || 'Sin descripción'}
                        </span>
                        <span
                          className={`shrink-0 rounded px-2 py-0.5 text-[10px] font-bold uppercase ${CLASE_BADGE_SOLVENCIA[item.estadoSolvencia]}`}
                        >
                          {ETIQUETA_SOLVENCIA[item.estadoSolvencia]}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Justificación de autorización con salvedades{' '}
                    <span className="text-red-600">*</span>
                  </label>
                  <span
                    className={`text-[11px] font-bold ${
                      justificacionValida ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {modalSalvedades.justificacion.trim().length} /{' '}
                    {modalSalvedades.minCaracteresJustificacion} caracteres mín.
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={modalSalvedades.justificacion}
                  onChange={(e) =>
                    modalSalvedades.onChangeJustificacion(e.target.value)
                  }
                  placeholder="Explica el motivo institucional por el cual se concluye esta subactividad con hallazgos pendientes (mínimo 15 caracteres)..."
                  className="w-full resize-none rounded-xl border-2 border-amber-300 bg-white p-3.5 text-sm text-slate-700 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-200"
                />
                {modalSalvedades.errorEnvio && (
                  <p className="mt-2 text-xs font-semibold text-red-700">
                    {modalSalvedades.errorEnvio}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-col-reverse justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4 sm:flex-row">
              <button
                type="button"
                disabled={modalSalvedades.estaConfirmando}
                onClick={modalSalvedades.onCancelar}
                className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-100"
              >
                Cancelar y revisar
              </button>
              <button
                type="button"
                disabled={!justificacionValida || modalSalvedades.estaConfirmando}
                onClick={() => void modalSalvedades.onConfirmar()}
                className="rounded-xl bg-amber-600 px-6 py-2.5 text-sm font-bold text-white shadow-md hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {modalSalvedades.estaConfirmando
                  ? 'Confirmando...'
                  : 'Confirmar Cierre con Salvedades'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
