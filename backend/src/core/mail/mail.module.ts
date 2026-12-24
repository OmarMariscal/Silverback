import { MAIL_PORT_TOKEN } from '@core/interfaces/mail/mail-port.interface';
import { Global, Module } from '@nestjs/common';
import { SmtpMailAdapter } from './smtp-mail.adapter';

@Global()
@Module({
  providers: [
    {
      provide: MAIL_PORT_TOKEN,
      useClass: SmtpMailAdapter,
    },
  ],
  exports: [MAIL_PORT_TOKEN],
})
export class MailModule {}
