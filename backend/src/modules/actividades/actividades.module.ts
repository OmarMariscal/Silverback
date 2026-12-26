import { Module } from '@nestjs/common';
import { ActividadesService } from './application/actividades.service';
import { SubactividadesService } from './application/subactividades.service';
import { SubactividadesSupervisionService } from './application/subactividades-supervision.service';
import { ActividadesController } from './infrastructure/http/actividades.controller';
import { SubactividadesController } from './infrastructure/http/subactividades.controller';
import { SubactividadesEjecucionController } from './infrastructure/http/subactividades-ejecucion.controller';
import { SubactividadesSupervisionController } from './infrastructure/http/subactividades-supervision.controller';
import { PrismaModule } from '@database/prisma.module';
import { ActividadMapper } from './infrastructure/mappers/actividad.mapper';
import { SubActividadMapper } from './infrastructure/mappers/subactividad.mapper';
import { EvidenciaMapper } from './infrastructure/mappers/evidencia.mapper';
import { EntregaSubActividadMapper } from './infrastructure/mappers/entrega-subactividad.mapper';
import { PrismaSubActividadQueryRepository } from './infrastructure/repositories/prisma-subactividad-query.repository';
import { PrismaSubactividadSupervisionQueryRepository } from './infrastructure/repositories/prisma-subactividad-supervision-query.repository';
import { PrismaActividadRepository } from './infrastructure/repositories/prisma-actividad.repository';
import { PrismaSubActividadRepository } from './infrastructure/repositories/prisma-subactividad.repository';
import { PrismaSubactividadSupervisionRepository } from './infrastructure/repositories/prisma-subactividad-supervision.repository';
import { ACTIVIDAD_REPOSITORY_TOKEN } from '@domain/actividad/actividad.repository.interface';
import { SUBACTIVIDAD_REPOSITORY_TOKEN } from '@domain/actividad/subactividad.repository.interface';
import { SUBACTIVIDAD_SUPERVISION_REPOSITORY_TOKEN } from './application/ports/subactividad-supervision.repository.interface';
import { SUBACTIVIDADES_QUERY_REPOSITORY_TOKEN } from './application/ports/subactividades-query.repository.interface';
import { SUBACTIVIDADES_SUPERVISION_QUERY_REPOSITORY_TOKEN } from './application/ports/subactividad-supervision-query.repository.interface';
import { ACTIVIDADES_QUERY_REPOSITORY_TOKEN } from './application/ports/actividades-query.repository.interface';
import { PrismaActividadQueryRepository } from './infrastructure/repositories/prisma-actividad-query.repository';

@Module({
  imports: [PrismaModule],
  controllers: [
    ActividadesController,
    SubactividadesController,
    SubactividadesEjecucionController,
    SubactividadesSupervisionController,
  ],
  providers: [
    ActividadMapper,
    SubActividadMapper,
    EvidenciaMapper,
    EntregaSubActividadMapper,
    ActividadesService,
    SubactividadesService,
    SubactividadesSupervisionService,
    {
      provide: ACTIVIDAD_REPOSITORY_TOKEN,
      useClass: PrismaActividadRepository,
    },
    {
      provide: SUBACTIVIDAD_REPOSITORY_TOKEN,
      useClass: PrismaSubActividadRepository,
    },
    {
      provide: SUBACTIVIDAD_SUPERVISION_REPOSITORY_TOKEN,
      useClass: PrismaSubactividadSupervisionRepository,
    },
    {
      provide: ACTIVIDADES_QUERY_REPOSITORY_TOKEN,
      useClass: PrismaActividadQueryRepository,
    },
    {
      provide: SUBACTIVIDADES_QUERY_REPOSITORY_TOKEN,
      useClass: PrismaSubActividadQueryRepository,
    },
    {
      provide: SUBACTIVIDADES_SUPERVISION_QUERY_REPOSITORY_TOKEN,
      useClass: PrismaSubactividadSupervisionQueryRepository,
    },
  ],
  exports: [ACTIVIDAD_REPOSITORY_TOKEN, SUBACTIVIDAD_REPOSITORY_TOKEN],
})
export class ActividadesModule {}
