import { AuthCookieTokens } from './auth-cookie-tokens.interface';
import { AuthSessionResponseDto } from '../dto/response/auth-session.response.dto';

export type ResultadoRefreshTransaccion =
  | { tipo: 'REUSO_DETECTADO' }
  | { tipo: 'REVOCADA' }
  | { tipo: 'EXPIRADA' }
  | { tipo: 'CUENTA_INACTIVA' }
  | {
      tipo: 'OK';
      response: AuthSessionResponseDto;
      cookies: AuthCookieTokens;
    };
