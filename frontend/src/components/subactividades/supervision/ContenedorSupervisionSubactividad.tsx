'use client';

import { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import BtnReintentar from '@/components/ui/BtnReintentar';
import EstadoCarga from '@/components/ui/EstadoCarga';
import { useSupervisionSubactividad } from '@/hooks/use-supervision-subactividad';
import { formatearFechaHoraLatam } from '@/lib/date-formatter';
import { obtenerTerminologiaActividad } from '@/lib/terminologia-actividad';
import { useSupervisionStore } from '@/store/subactividades-supervision.store';
import type { PanelEvidenciasSupervisionProps } from '@/types/subactividades-supervision-contratos';
import { CabeceraSupervision } from './CabeceraSupervision';
import { HistorialSupervision } from './HistorialSupervision';
import { InformacionPlantel } from './InformacionPlantel';
import { ModalCierreSalvedades } from './ModalCierreSalvedades';
import { PanelDictamenObservaciones } from './PanelDictamenObservaciones';
import { PanelEvidenciasSupervision } from './PanelEvidenciasSupervision';
import {
  VistaHistoricaSupervision,
  type SnapshotHistoricoSupervisionProps,
} from './VistaHistoricaSupervision';
import { VistaSoloLecturaSupervision } from './VistaSoloLecturaSupervision';

interface ContenedorSupervisionSubactividadProps {
  subActividadId: string;
}

function extraerIdEvidencia(origen: unknown): string | undefined {
  if (!origen || typeof origen !== 'object') return undefined;
  const obj = origen as Record<string, unknown>;
  const candidatos = [
    obj.id,
    obj.archivo_id,
    obj.archivoId,
    obj.evidencia_id,
    obj.evidenciaId,
    obj._id,
  ];

  for (const valor of candidatos) {
    if (typeof valor === 'string' && valor.trim().length > 0 && valor !== 'undefined') {
      return valor;
    }
  }
  return undefined;
}

function extraerNombreEvidenciaRaw(origen: unknown): string | undefined {
  if (!origen || typeof origen !== 'object') return undefined;
  const obj = origen as Record<string, unknown>;
  const candidatos = [obj.nombre_original, obj.nombreOriginal, obj.nombre];

  for (const valor of candidatos) {
    if (typeof valor === 'string' && valor.trim().length > 0) {
      return valor;
    }
  }
  return undefined;
}

function obtenerEvidenciasRawDesdeEntrega(entregaActual: unknown): unknown[] {
  if (!entregaActual || typeof entregaActual !== 'object') return [];
  const obj = entregaActual as Record<string, unknown>;
  if (Array.isArray(obj.evidencias)) return obj.evidencias;
  if (Array.isArray(obj.archivos)) return obj.archivos;
  return [];
}

export function ContenedorSupervisionSubactividad({
  subActividadId,
}: ContenedorSupervisionSubactividadProps) {
  const router = useRouter();
  const {
    viewModel,
    versionHistoricaDetalle,
    estaCargandoVersionHistorica,
    recargar,
    limpiarAvisoGlobal,
  } = useSupervisionSubactividad(subActividadId);

  const vistaRaw = useSupervisionStore((state) => state.vistaRaw);
  const abrirEvidencia = useSupervisionStore((state) => state.abrirEvidencia);
  const evidenciaPreviewCargandoId = useSupervisionStore(
    (state) => state.evidenciaPreviewCargandoId,
  );
  const evidenciaDescargandoId = useSupervisionStore(
    (state) => state.evidenciaDescargandoId,
  );

  const panelEvidenciasNormalizado = useMemo<PanelEvidenciasSupervisionProps | null>(() => {
    if (!viewModel.panelEvidencias) return null;

    const evidenciasRaw = obtenerEvidenciasRawDesdeEntrega(vistaRaw?.entrega_actual);

    const evidencias = viewModel.panelEvidencias.evidencias.map((ev, index) => {
      const rawCorrespondiente =
        evidenciasRaw.find(
          (item) => extraerNombreEvidenciaRaw(item) === ev.nombreOriginal,
        ) ?? evidenciasRaw[index];

      const idResuelto =
        extraerIdEvidencia(ev) ?? extraerIdEvidencia(rawCorrespondiente) ?? '';

      return {
        ...ev,
        id: idResuelto,
        estaCargandoPreview: Boolean(
          idResuelto && evidenciaPreviewCargandoId === idResuelto,
        ),
        estaDescargando: Boolean(
          idResuelto && evidenciaDescargandoId === idResuelto,
        ),
      };
    });

    return {
      ...viewModel.panelEvidencias,
      evidencias,
      onPrevisualizar: (archivoId) => abrirEvidencia(archivoId, 'inline'),
      onDescargar: (archivoId) => abrirEvidencia(archivoId, 'attachment'),
    };
  }, [
    viewModel.panelEvidencias,
    vistaRaw,
    abrirEvidencia,
    evidenciaPreviewCargandoId,
    evidenciaDescargandoId,
  ]);

  const snapshotHistoricoProps = useMemo<SnapshotHistoricoSupervisionProps | null>(() => {
    if (!versionHistoricaDetalle || !viewModel.cabecera) return null;

    const tipo = viewModel.cabecera.tipo;
    const terminologia = obtenerTerminologiaActividad(tipo);

    return {
      tipo,
      versionNumero: versionHistoricaDetalle.version_visualizada,
      fechaEnvioTexto: formatearFechaHoraLatam(versionHistoricaDetalle.fecha_envio_contralor),
      fechaDictamenTexto: versionHistoricaDetalle.fecha_dictamen
        ? formatearFechaHoraLatam(versionHistoricaDetalle.fecha_dictamen)
        : null,
      autorizadaConPendientes: Boolean(versionHistoricaDetalle.autorizada_con_pendientes),
      comentarioContralor: versionHistoricaDetalle.mensaje_envio ?? null,
      comentarioDictamen: versionHistoricaDetalle.comentario_dictamen ?? null,
      dictaminadoPorNombre: versionHistoricaDetalle.dictaminado_por?.nombre_completo ?? null,
      evidencias: versionHistoricaDetalle.evidencias.map((ev) => ({
        id: extraerIdEvidencia(ev) ?? '',
        nombre: ev.nombre,
        pesoFormateado: ev.peso_formateado,
        fechaSubidaTexto: formatearFechaHoraLatam(ev.fecha_subida),
        permitePrevisualizacion: ev.permite_previsualizacion,
      })),
      observaciones: versionHistoricaDetalle.observaciones.map((obs) => ({
        id: obs.id,
        correlativo: obs.correlativo || terminologia.formatearCorrelativo(obs.numero),
        texto: obs.texto,
        versionOrigen: obs.version_origen,
        versionSolventada: obs.version_solventada ?? null,
        estadoSolvencia: obs.estado_solvencia ?? null,
      })),
      onPrevisualizarEvidencia: (archivoId) => abrirEvidencia(archivoId, 'inline'),
      onDescargarEvidencia: (archivoId) => abrirEvidencia(archivoId, 'attachment'),
    };
  }, [versionHistoricaDetalle, viewModel.cabecera, abrirEvidencia]);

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
        role="alert"
        className="mx-auto max-w-2xl rounded-2xl border border-amber-200 bg-amber-50 p-8 text-amber-950 shadow-sm"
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
        <div className="mt-6">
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
          'Verifica tu conexión con el servidor e intenta nuevamente.'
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
    panelDictamen,
    vistaSoloLectura,
    modalSalvedades,
    historial,
    mensajeAvisoGlobal,
  } = viewModel;

  return (
    <div className="mx-auto max-w-[1600px] space-y-6">
      {mensajeAvisoGlobal && (
        <div
          role="status"
          className="flex items-center justify-between gap-4 rounded-xl border border-indigo-200 bg-indigo-50 px-5 py-3.5 text-sm font-semibold text-indigo-950 shadow-xs"
        >
          <span>{mensajeAvisoGlobal}</span>
          <button
            type="button"
            onClick={limpiarAvisoGlobal}
            className="shrink-0 rounded-lg border border-indigo-200 bg-white px-3 py-1 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100"
          >
            Cerrar
          </button>
        </div>
      )}

      {historial.estaEnVersionHistorica && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-5 py-3.5 text-sm text-amber-950 shadow-xs">
          <span className="font-bold">
            Estás visualizando un registro histórico inmutable en modo solo lectura.
          </span>
          <button
            type="button"
            onClick={() => historial.onVolverAVersionActual?.()}
            className="rounded-lg bg-amber-600 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-amber-700"
          >
            Volver a la versión actual
          </button>
        </div>
      )}

      <CabeceraSupervision {...cabecera} />

      <div className="grid grid-cols-1 items-start gap-8 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          {historial.estaEnVersionHistorica ? (
            estaCargandoVersionHistorica || !snapshotHistoricoProps ? (
              <EstadoCarga
                variante="spinner"
                mensaje="Cargando snapshot inmutable de la versión histórica..."
              />
            ) : (
              <VistaHistoricaSupervision {...snapshotHistoricoProps} />
            )
          ) : (
            <>
              {panelEvidenciasNormalizado && (
                <PanelEvidenciasSupervision {...panelEvidenciasNormalizado} />
              )}
              {panelDictamen && <PanelDictamenObservaciones {...panelDictamen} />}
              {vistaSoloLectura && <VistaSoloLecturaSupervision {...vistaSoloLectura} />}
            </>
          )}
        </div>

        <aside className="space-y-6">
          {informacionPlantel && <InformacionPlantel {...informacionPlantel} />}
          <HistorialSupervision {...historial} />
        </aside>
      </div>

      <ModalCierreSalvedades {...modalSalvedades} />
    </div>
  );
}