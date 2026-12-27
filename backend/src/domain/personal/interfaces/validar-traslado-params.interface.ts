import { Actor } from '@domain/roles/actor.interface';
import { CentroDestinoGestion } from './centro-destino-gestion.interface';
import { SujetoGestionPersonal } from './sujeto-gestion-personal.interface';

export interface ValidarTrasladoParams {
  actor: Actor;
  usuario: SujetoGestionPersonal;
  centroDestino: CentroDestinoGestion | null;
  motivo?: string | null;
}
