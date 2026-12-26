export interface AuthConfig {
  jwtAccessSecret: string;
  jwtAccessMaxAgeMs: number;
  jwtAccessExpiresInSeconds: number;
  refreshTtlDays: number;
  refreshRememberTtlDays: number;
  invitationTtlHours: number;
  passwordResetTtlMinutes: number;
  frontendUrl: string;
  isProduction: boolean;
}
