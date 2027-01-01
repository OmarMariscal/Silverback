import { EnviarInvitacionParams } from '@core/interfaces/mail/enviar-invitacion-params.interface';
import { EnviarRecuperacionPasswordParams } from '@core/interfaces/mail/enviar-recuperacion-password-params.interface';
import { IMailPort } from '@core/interfaces/mail/mail-port.interface';

export class InMemoryMailSpy implements IMailPort {
  public readonly invitaciones: EnviarInvitacionParams[] = [];
  public readonly recuperaciones: EnviarRecuperacionPasswordParams[] = [];

  async enviarInvitacion(params: EnviarInvitacionParams): Promise<void> {
    this.invitaciones.push(params);
  }

  async enviarRecuperacionPassword(
    params: EnviarRecuperacionPasswordParams,
  ): Promise<void> {
    this.recuperaciones.push(params);
  }

  public limpiar(): void {
    this.invitaciones.length = 0;
    this.recuperaciones.length = 0;
  }

  public ultimaInvitacionPara(
    correo: string,
  ): EnviarInvitacionParams | undefined {
    const objetivo = correo.trim().toLowerCase();
    return [...this.invitaciones]
      .reverse()
      .find((m) => m.destinatario.trim().toLowerCase() === objetivo);
  }

  public ultimaRecuperacionPara(
    correo: string,
  ): EnviarRecuperacionPasswordParams | undefined {
    const objetivo = correo.trim().toLowerCase();
    return [...this.recuperaciones]
      .reverse()
      .find((m) => m.destinatario.trim().toLowerCase() === objetivo);
  }
}
