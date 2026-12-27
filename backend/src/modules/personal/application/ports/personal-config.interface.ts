export interface PersonalConfig {
  invitationTtlHours: number;
  passwordResetTtlMinutes: number;
  allowedEmailDomains: string | null;
  frontendUrl: string;
}
