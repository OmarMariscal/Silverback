import { AuthSessionResponseDto } from '../dto/response/auth-session.response.dto';
import { AuthCookieTokens } from './auth-cookie-tokens.interface';

export interface AuthSessionResult {
  response: AuthSessionResponseDto;
  cookies: AuthCookieTokens;
}
