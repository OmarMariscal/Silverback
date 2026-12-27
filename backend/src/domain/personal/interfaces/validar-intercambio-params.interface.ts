import { Actor } from '@domain/roles/actor.interface';
import { SujetoGestionPersonal } from './sujeto-gestion-personal.interface';

export interface ValidarIntercambioParams {
  actor: Actor;
  contralorA: SujetoGestionPersonal;
  contralorB: SujetoGestionPersonal;
  motivo?: string | null;
}
