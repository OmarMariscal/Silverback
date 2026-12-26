import { PrismaModule } from '@database/prisma.module';
import { Module } from '@nestjs/common';
import { PersonalService } from './application/personal.service';
import { PERSONAL_QUERY_REPOSITORY_TOKEN } from './application/ports/personal-query-repository.interface';
import { PERSONAL_REPOSITORY_TOKEN } from './application/ports/personal-repository.interface';
import { PersonalController } from './infrastructure/http/personal.controller';
import { PersonalResponseMapper } from './infrastructure/mappers/personal-response.mapper';
import { PrismaPersonalQueryRepository } from './infrastructure/repositories/prisma-personal-query.repository';
import { PrismaPersonalRepository } from './infrastructure/repositories/prisma-personal.repository';

@Module({
  imports: [PrismaModule],
  controllers: [PersonalController],
  providers: [
    PersonalResponseMapper,
    PersonalService,
    {
      provide: PERSONAL_QUERY_REPOSITORY_TOKEN,
      useClass: PrismaPersonalQueryRepository,
    },
    {
      provide: PERSONAL_REPOSITORY_TOKEN,
      useClass: PrismaPersonalRepository,
    },
  ],
})
export class PersonalModule {}
