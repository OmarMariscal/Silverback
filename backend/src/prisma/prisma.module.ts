import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { UNIT_OF_WORK_TOKEN } from '@core/interfaces/unit-of-work.interface';
import { PrismaUnitOfWork } from './prisma-unit-of-work';
import { ScopeSeguridadPrisma } from './scope-seguridad.prisma';

@Global()
@Module({
  providers: [
    PrismaService,
    ScopeSeguridadPrisma,
    // Unidad de Trabajo
    {
      provide: UNIT_OF_WORK_TOKEN,
      useClass: PrismaUnitOfWork,
    },
  ],
  exports: [PrismaService, ScopeSeguridadPrisma, UNIT_OF_WORK_TOKEN],
})
export class PrismaModule {}
