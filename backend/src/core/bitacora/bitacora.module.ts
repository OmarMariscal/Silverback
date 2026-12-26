import { BITACORA_SEGURIDAD_TOKEN } from '@core/interfaces/bitacora/bitacora-seguridad-port.interface';
import { Global, Module } from '@nestjs/common';
import { PrismaBitacoraSeguridadRepository } from './prisma-bitacora-seguridad.repository';

@Global()
@Module({
  providers: [
    {
      provide: BITACORA_SEGURIDAD_TOKEN,
      useClass: PrismaBitacoraSeguridadRepository,
    },
  ],
  exports: [BITACORA_SEGURIDAD_TOKEN],
})
export class BitacoraModule {}
