import { EnviarInvitacionParams } from './enviar-invitacion-params.interface';
import { EnviarRecuperacionPasswordParams } from './enviar-recuperacion-password-params.interface';

export const MAIL_PORT_TOKEN = Symbol('MAIL_PORT_TOKEN');

export interface IMailPort {
  /**
   * Envía un correo institucional de invitación para activar una nueva cuenta en SIMA.
   */
  enviarInvitacion(params: EnviarInvitacionParams): Promise<void>;

  /**
   * Envía un correo con enlace temporal de un solo uso para restablecer la contraseña.
   */
  enviarRecuperacionPassword(
    params: EnviarRecuperacionPasswordParams,
  ): Promise<void>;
}
