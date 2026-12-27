import { Roles } from '@domain/roles/roles.enum';

export interface AccessTokenPayload {
  sub: string;
  rol: Roles;
  tv: number;
  sid: string | null;
  iat?: number;
  exp?: number;
}
