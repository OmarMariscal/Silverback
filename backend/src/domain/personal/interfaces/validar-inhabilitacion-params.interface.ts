import { Actor } from '@domain/roles/actor.interface';
import { SujetoGestionPersonal } from './sujeto-gestion-personal.interface';

export interface ValidarInhabilitacionParams {
  actor: Actor;
  usuario: SujetoGestionPersonal;
  motivoBaja: string;
  actorUsuarioId?: string;
}
