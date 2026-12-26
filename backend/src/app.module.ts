import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule } from '@nestjs/throttler';
import { PrismaModule } from '@database/prisma.module';
import { StorageModule } from '@storage/storage.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './core/auth/auth.module';
import { BitacoraModule } from './core/bitacora/bitacora.module';
import { MailModule } from './core/mail/mail.module';
import { ActividadesModule } from './modules/actividades/actividades.module';
import { PoasModule } from './modules/poas/poas.module';
import { CatalogoModule } from './modules/catalogo/catalogo.module';
import { AuditoresModule } from './modules/auditores/auditores.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { CentrosModule } from './modules/centros/centros.module';
import { PersonalModule } from './modules/personal/personal.module';
import { GarbageCollectorModule } from './modules/garbage-collector/garbage-collector.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', 'backend/.env'],
    }),
    ThrottlerModule.forRoot([
      {
        name: 'default',
        ttl: 60_000,
        limit: 120,
      },
    ]),
    ScheduleModule.forRoot(), // [TASK-07] Habilitar programación de tareas cron
    PrismaModule,
    MailModule,
    BitacoraModule,
    StorageModule,
    AuthModule,
    ActividadesModule,
    PoasModule,
    CatalogoModule,
    AuditoresModule,
    DashboardModule,
    CentrosModule,
    PersonalModule,
    GarbageCollectorModule, // [TASK-07] Módulo de recolección de archivos huérfanos
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
