import { ConfigService } from '@nestjs/config';
import { PersonalConfig } from '../../application/ports/personal-config.interface';

export const MS_POR_MINUTO_PERSONAL = 60_000;
export const MS_POR_HORA_PERSONAL = 3_600_000;

function parsearEnteroPositivo(
  valor: string | undefined,
  fallback: number,
): number {
  if (!valor) {
    return fallback;
  }

  const parsed = Number.parseInt(valor.trim(), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function cargarPersonalConfig(
  configService: ConfigService,
): PersonalConfig {
  const invitationTtlHours = parsearEnteroPositivo(
    configService.get<string>('INVITATION_TTL_HOURS'),
    72,
  );
  const passwordResetTtlMinutes = parsearEnteroPositivo(
    configService.get<string>('PASSWORD_RESET_TTL_MINUTES'),
    30,
  );
  const allowedEmailDomainsRaw = configService
    .get<string>('ALLOWED_EMAIL_DOMAINS', '')
    .trim();
  const frontendUrl = configService
    .get<string>('FRONTEND_URL', 'http://localhost:3001')
    .trim()
    .replace(/\/+$/, '');

  return {
    invitationTtlHours,
    passwordResetTtlMinutes,
    allowedEmailDomains:
      allowedEmailDomainsRaw.length > 0 ? allowedEmailDomainsRaw : null,
    frontendUrl,
  };
}
