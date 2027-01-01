import { CentroGestionItemDto } from '@modules/centros/dto/response/centros-gestion.response.dto';
import { FiltrosPoaDeCentro } from './filtros/poa-de-centro.filter';
import { PoaDeCentroResult } from './results/poa-de-centro.result';

export const CENTROS_QUERY_REPOSITORY_TOKEN = Symbol(
  'CENTROS_QUERY_REPOSITORY_TOKEN',
);

export interface ICentrosQueryRepository {
  /**
   * Endpoint: GET /api/v1/centros/:centroId/poa
   * Propósito: Detalle de la POA de un centro (por año) para la Jefatura.
   * Reglas: Solo si el centro está bajo la jurisdicción de la Jefa (`centro.jefa.usuario_id`).
   */
  obtenerPoaDeCentro(
    filtros: FiltrosPoaDeCentro,
  ): Promise<PoaDeCentroResult | null>;

  listarCentrosGlobal(): Promise<CentroGestionItemDto[]>;
}