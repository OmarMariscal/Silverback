import { EnviarInvitacionParams } from '@core/interfaces/mail/enviar-invitacion-params.interface';
import { EnviarRecuperacionPasswordParams } from '@core/interfaces/mail/enviar-recuperacion-password-params.interface';
import { IMailPort } from '@core/interfaces/mail/mail-port.interface';
import { Roles } from '@domain/roles/roles.enum';
import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, type Transporter } from 'nodemailer';

const ETIQUETA_ROL: Record<Roles, string> = {
  [Roles.CONTRALOR_GENERAL]: 'Contralor General',
  [Roles.JEFA]: 'Jefatura de Auditoría',
  [Roles.CONTRALOR]: 'Contralor Titular',
  [Roles.AUDITOR]: 'Auditor',
};

function escaparHtml(valor: string): string {
  return valor
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

@Injectable()
export class SmtpMailAdapter implements IMailPort {
  private readonly logger = new Logger(SmtpMailAdapter.name);
  private readonly transporter: Transporter;
  private readonly mailFrom: string;

  constructor(private readonly configService: ConfigService) {
    const host = this.configService.get<string>('SMTP_HOST', 'mailpit');
    const portRaw = this.configService.get<string>('SMTP_PORT', '1025');
    const portParsed = Number.parseInt(portRaw, 10);
    const port = Number.isNaN(portParsed) ? 1025 : portParsed;
    const secure =
      this.configService.get<string>('SMTP_SECURE', 'false') === 'true';
    const user = this.configService.get<string>('SMTP_USER', '');
    const pass = this.configService.get<string>('SMTP_PASS', '');

    this.mailFrom = this.configService.get<string>(
      'MAIL_FROM',
      'no-reply@silverback.udg.mx',
    );

    this.transporter = createTransport({
      host,
      port,
      secure,
      ...(user && pass ? { auth: { user, pass } } : {}),
    });
  }

  async enviarInvitacion(params: EnviarInvitacionParams): Promise<void> {
    const rolEtiqueta = ETIQUETA_ROL[params.rol];
    const centroDescripcion =
      params.centroNombre && params.centroClave
        ? `${params.centroNombre} (${params.centroClave})`
        : (params.centroNombre ?? 'Pendiente de asignación');

    const nombreHtml = escaparHtml(params.nombreCompleto);
    const rolHtml = escaparHtml(rolEtiqueta);
    const centroHtml = escaparHtml(centroDescripcion);
    const emisorHtml = escaparHtml(params.emitidoPorNombre);
    const enlaceHtml = escaparHtml(params.enlaceActivacion);

    const subject = 'Invitación para activar tu cuenta en SIMA';
    const text = [
      `Hola ${params.nombreCompleto},`,
      '',
      `${params.emitidoPorNombre} te ha invitado a activar tu cuenta en el Sistema Integral de Monitoreo de Auditorías (SIMA).`,
      `Rol asignado: ${rolEtiqueta}`,
      `Centro Universitario: ${centroDescripcion}`,
      '',
      `Activa tu cuenta y define tu contraseña en el siguiente enlace (vigente por ${params.expiraEnHoras} horas):`,
      params.enlaceActivacion,
      '',
      'Si no esperabas este correo, puedes ignorarlo.',
    ].join('\n');

    const html = `
      <div style="font-family: Arial, sans-serif; color: #1e293b; max-width: 600px; margin: 0 auto; line-height: 1.5;">
        <h2 style="color: #0f172a; margin-bottom: 16px;">Invitación a SIMA</h2>
        <p>Hola <strong>${nombreHtml}</strong>,</p>
        <p><strong>${emisorHtml}</strong> te ha invitado a activar tu cuenta en el Sistema Integral de Monitoreo de Auditorías (SIMA).</p>
        <table style="width: 100%; border-collapse: collapse; margin: 16px 0; background: #f8fafc; border: 1px solid #e2e8f0;">
          <tr>
            <td style="padding: 10px 12px; font-weight: bold; width: 40%;">Rol asignado</td>
            <td style="padding: 10px 12px;">${rolHtml}</td>
          </tr>
          <tr>
            <td style="padding: 10px 12px; font-weight: bold; border-top: 1px solid #e2e8f0;">Centro Universitario</td>
            <td style="padding: 10px 12px; border-top: 1px solid #e2e8f0;">${centroHtml}</td>
          </tr>
        </table>
        <p style="margin: 24px 0;">
          <a href="${enlaceHtml}" style="background: #1d4ed8; color: #ffffff; text-decoration: none; padding: 12px 20px; border-radius: 6px; display: inline-block; font-weight: bold;">
            Activar cuenta
          </a>
        </p>
        <p style="font-size: 13px; color: #475569;">
          Este enlace es de un solo uso y expirará en <strong>${params.expiraEnHoras} horas</strong>.
        </p>
        <p style="font-size: 12px; color: #64748b; margin-top: 24px;">
          Si no esperabas esta invitación, puedes ignorar este mensaje.
        </p>
      </div>
    `.trim();

    await this.enviarCorreo(params.destinatario, subject, text, html);
  }

  async enviarRecuperacionPassword(
    params: EnviarRecuperacionPasswordParams,
  ): Promise<void> {
    const nombreHtml = escaparHtml(params.nombreCompleto);
    const enlaceHtml = escaparHtml(params.enlaceRestablecimiento);

    const motivoTexto = params.asistidoPorJefatura
      ? 'La Jefatura de Auditoría ha generado un enlace para ayudarte a restablecer tu contraseña en SIMA.'
      : 'Recibimos una solicitud para restablecer la contraseña de tu cuenta en SIMA.';

    const subject = 'Restablecimiento de contraseña — SIMA';
    const text = [
      `Hola ${params.nombreCompleto},`,
      '',
      motivoTexto,
      '',
      `Define una nueva contraseña en el siguiente enlace (vigente por ${params.expiraEnMinutos} minutos):`,
      params.enlaceRestablecimiento,
      '',
      'Si no solicitaste este cambio, puedes ignorar este mensaje; tu contraseña actual seguirá vigente.',
    ].join('\n');

    const html = `
      <div style="font-family: Arial, sans-serif; color: #1e293b; max-width: 600px; margin: 0 auto; line-height: 1.5;">
        <h2 style="color: #0f172a; margin-bottom: 16px;">Restablecer contraseña</h2>
        <p>Hola <strong>${nombreHtml}</strong>,</p>
        <p>${escaparHtml(motivoTexto)}</p>
        <p style="margin: 24px 0;">
          <a href="${enlaceHtml}" style="background: #1d4ed8; color: #ffffff; text-decoration: none; padding: 12px 20px; border-radius: 6px; display: inline-block; font-weight: bold;">
            Restablecer contraseña
          </a>
        </p>
        <p style="font-size: 13px; color: #475569;">
          Este enlace es de un solo uso y expirará en <strong>${params.expiraEnMinutos} minutos</strong>.
        </p>
        <p style="font-size: 12px; color: #64748b; margin-top: 24px;">
          Si no solicitaste este cambio, puedes ignorar este correo. Tu contraseña actual no será modificada.
        </p>
      </div>
    `.trim();

    await this.enviarCorreo(params.destinatario, subject, text, html);
  }

  private async enviarCorreo(
    destinatario: string,
    subject: string,
    text: string,
    html: string,
  ): Promise<void> {
    try {
      await this.transporter.sendMail({
        from: this.mailFrom,
        to: destinatario,
        subject,
        text,
        html,
      });
      this.logger.log(`Correo "${subject}" enviado a ${destinatario}`);
    } catch (error) {
      const detalle =
        error instanceof Error ? error.message : 'Error SMTP desconocido';
      this.logger.error(
        `No se pudo enviar el correo "${subject}" a ${destinatario}: ${detalle}`,
      );
      throw new InternalServerErrorException(
        'No fue posible enviar el correo institucional en este momento.',
      );
    }
  }
}
