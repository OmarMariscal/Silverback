import { AuthCookieTokens } from './auth-cookie-tokens.interface';
import { AuthSessionResponseDto } from '../dto/response/auth-session.response.dto';

export type ResultadoLoginTransaccion =
  | { tipo: 'CREDENCIALES_INVALIDAS' }
  | { tipo: 'CUENTA_INACTIVA' }
  | {
      tipo: 'OK';
      response: AuthSessionResponseDto;
      cookies: AuthCookieTokens;
    };
