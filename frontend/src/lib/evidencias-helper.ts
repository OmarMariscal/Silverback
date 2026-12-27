// frontend/src/lib/evidencias-helper.ts
// Helper compartido para ambos roles (CONTRALOR y JEFA) para previsualización inline y descarga
// segura de evidencias desde S3 / SeaweedFS mediante URLs prefirmadas efímeras.
// Cumple 05-arquitectura-frontend.md §5:
//   - modo === 'inline': abre la nueva pestaña sincrónicamente antes del await SIN 'noopener' en features
//     para conservar la referencia de Window (evitando que retorne null y quede en about:blank),
//     aísla window.opener manualmente y navega a la URL efímera al resolver el fetch.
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

function dispararEnlaceNuevaPestana(url: string): void {
  const elementoA = document.createElement('a');
  elementoA.href = url;
  elementoA.target = '_blank';
  elementoA.rel = 'noopener noreferrer';
  document.body.appendChild(elementoA);
  elementoA.click();
  document.body.removeChild(elementoA);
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

  // IMPORTANTE (Fix #84): NO pasar 'noopener,noreferrer' en el 3er argumento de window.open
  // porque el estándar HTML obliga a retornar `null`, dejando la pestaña en `about:blank` sin URL.
  // Se abre sincrónicamente dentro del gesto de clic y se anula `opener` manualmente.
  const ventanaPreview =
    modo === 'inline' && esNavegador ? window.open('about:blank', '_blank') : null;

  if (ventanaPreview) {
    ventanaPreview.opener = null;
  }

  try {
    const link = await subactividadesService.getLinkEvidencia(
      subActividadId,
      versionId,
      archivoId,
      modo,
    );

    if (esNavegador && link.url_descarga_efimera) {
      if (modo === 'inline') {
        if (ventanaPreview && !ventanaPreview.closed) {
          ventanaPreview.location.replace(link.url_descarga_efimera);
        } else {
          dispararEnlaceNuevaPestana(link.url_descarga_efimera);
        }
      } else {
        dispararEnlaceNuevaPestana(link.url_descarga_efimera);
      }
    } else if (ventanaPreview && !ventanaPreview.closed) {
      ventanaPreview.close();
    }

    return link;
  } catch (error) {
    if (ventanaPreview && !ventanaPreview.closed) {
      ventanaPreview.close();
    }
    throw error;
  }
}
