import { DominioExceptionFilter } from '@core/filters/dominio-exception.filter';
import { PrismaClientExceptionFilter } from '@core/filters/prisma-client-exception.filter';
import { MAIL_PORT_TOKEN } from '@core/interfaces/mail/mail-port.interface';
import { PrismaService } from '@database/prisma.service';
import { ValidationPipe } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import { AppModule } from '../../src/app.module';
import { InMemoryMailSpy } from './in-memory-mail.spy';

export const HEADER_CSRF = { 'X-Requested-With': 'Silverback' };

export interface ContextoAppE2E {
  app: NestExpressApplication;
  prisma: PrismaService;
  mailSpy: InMemoryMailSpy;
}

export async function crearAppE2E(): Promise<ContextoAppE2E> {
  const mailSpy = new InMemoryMailSpy();

  const moduleFixture = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(MAIL_PORT_TOKEN)
    .useValue(mailSpy)
    .compile();

  const app = moduleFixture.createNestApplication<NestExpressApplication>();

  app.use(cookieParser());
  app.setGlobalPrefix('api/v1');

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const { httpAdapter } = app.get<HttpAdapterHost>(HttpAdapterHost);
  app.useGlobalFilters(new PrismaClientExceptionFilter(httpAdapter));
  app.useGlobalFilters(new DominioExceptionFilter());

  await app.init();

  const prisma = app.get(PrismaService);
  return { app, prisma, mailSpy };
}

export async function limpiarBaseDeDatos(prisma: PrismaService): Promise<void> {
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE
      "BitacoraSeguridad",
      "HistorialAsignacionCentro",
      "TokenRecuperacion",
      "InvitacionUsuario",
      "SesionUsuario",
      "Observacion",
      "Evidencia",
      "EntregaSubActividad",
      "SubActividad",
      "ActividadAuditor",
      "Actividad",
      "Poa",
      "BancoSubActividad",
      "BancoActividad",
      "Auditor",
      "Contralor",
      "Jefa",
      "Usuario",
      "CentroUniversitario"
    RESTART IDENTITY CASCADE;
  `);
}

export function extraerTokenDesdeEnlace(enlace: string): string {
  const url = new URL(enlace);
  const token = url.searchParams.get('token');
  if (!token) {
    throw new Error(`El enlace no contiene query param 'token': ${enlace}`);
  }
  return token;
}
