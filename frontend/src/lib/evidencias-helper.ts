// frontend/src/lib/evidencias-helper.ts
// Helper compartido para ambos roles (CONTRALOR y JEFA) para previsualización inline y descarga
// segura de evidencias desde S3 / SeaweedFS mediante URLs prefirmadas efímeras.
// Cumple 05-arquitectura-frontend.md §5:
//   - modo === 'inline': abre la nueva pestaña sincrónicamente antes del await para evitar bloqueo de pop-ups.
//   - modo === 'attachment': inyecta un <a> dinámico con target="_blank" para disparar la descarga nativa.

import { subactividadesService } from '@/services/subactividades.service';
import type {
  LinkDescargaContratoDto,
  LinkDescargaModoApi,
} from '@/types/subactividades-supervision-api';

export interface EvidenciaIdentificadores {
  subActividadId: string;
  versionId: string;
  archivoId: string;
}

/**
 * Solicita una Pre-Signed URL temporal al backend y abre (inline) o descarga (attachment) la evidencia.
 * Soporta tanto argumentos posicionales (backlog.md) como un objeto de identificadores (Notion).
 * Propaga cualquier error HTTP (ej. 403 ACCESO_DENEGADO o 404) para que el store llamador muestre feedback.
 */
export async function abrirODescargarEvidencia(
  subActividadId: string,
  versionId: string,
  archivoId: string,
  modo?: LinkDescargaModoApi,
): Promise<LinkDescargaContratoDto>;
export async function abrirODescargarEvidencia(
  ids: EvidenciaIdentificadores,
  modo?: LinkDescargaModoApi,
): Promise<LinkDescargaContratoDto>;
export async function abrirODescargarEvidencia(
  subActividadIdOrIds: string | EvidenciaIdentificadores,
  versionIdOrModo?: string | LinkDescargaModoApi,
  archivoIdArg?: string,
  modoArg: LinkDescargaModoApi = 'attachment',
): Promise<LinkDescargaContratoDto> {
  let subActividadId: string;
  let versionId: string;
  let archivoId: string;
  let modo: LinkDescargaModoApi;

  if (typeof subActividadIdOrIds === 'object') {
    subActividadId = subActividadIdOrIds.subActividadId;
    versionId = subActividadIdOrIds.versionId;
    archivoId = subActividadIdOrIds.archivoId;
    modo =
      versionIdOrModo === 'inline' || versionIdOrModo === 'attachment'
        ? versionIdOrModo
        : 'attachment';
  } else {
    subActividadId = subActividadIdOrIds;
    versionId = versionIdOrModo ?? '';
    archivoId = archivoIdArg ?? '';
    modo = modoArg;
  }

  const esNavegador = typeof window !== 'undefined';

  // Para modo inline, abrir la pestaña antes del fetch asíncrono evita que el navegador bloquee el pop-up
  const ventanaPreview =
    modo === 'inline' && esNavegador
      ? window.open('', '_blank', 'noopener,noreferrer')
      : null;

  try {
    const link = await subactividadesService.getLinkEvidencia(
      subActividadId,
      versionId,
      archivoId,
      modo,
    );

    if (esNavegador && link.url_descarga_efimera) {
      if (modo === 'inline') {
        if (ventanaPreview) {
          ventanaPreview.location.href = link.url_descarga_efimera;
        } else {
          window.open(link.url_descarga_efimera, '_blank', 'noopener,noreferrer');
        }
      } else {
        const elementoA = document.createElement('a');
        elementoA.href = link.url_descarga_efimera;
        elementoA.target = '_blank';
        elementoA.rel = 'noopener noreferrer';
        document.body.appendChild(elementoA);
        elementoA.click();
        document.body.removeChild(elementoA);
      }
    }

    return link;
  } catch (error) {
    if (ventanaPreview) {
      ventanaPreview.close();
    }
    throw error;
  }
}
