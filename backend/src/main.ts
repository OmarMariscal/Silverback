import { NestFactory, HttpAdapterHost } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import * as fs from 'fs';
import * as path from 'path';
import { ActividadesDirectorioAsignacionJefa } from './modules/actividades/dto/response/actividades-directorio-asignacion-jefa.dto';
import { ActividadesDirectorioAsignacionContralor } from './modules/actividades/dto/response/actividades-directorio-asignacion-contralor.dto';
import { PrismaClientExceptionFilter } from '@core/filters/prisma-client-exception.filter';
import { DominioExceptionFilter } from '@core/filters/dominio-exception.filter';

function obtenerOrigenesCors(): Set<string> {
  const raw = process.env.CORS_ALLOWED_ORIGINS ?? 'http://localhost:3001';
  const origenes = raw
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
  return new Set(origenes);
}

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  if (process.env.NODE_ENV === 'production') {
    app.set('trust proxy', 1);
  }

  app.use(cookieParser());

  //Prefijo Global para el Versionado de la API
  app.setGlobalPrefix('api/v1');

  const allowedOrigins = obtenerOrigenesCors();
  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void,
    ) => {
      if (!origin || allowedOrigins.has(origin)) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  });

  //Class-Validator
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  //Configurar el filtro de excepciones global de prisma
  const { httpAdapter } = app.get<HttpAdapterHost>(HttpAdapterHost);
  app.useGlobalFilters(new PrismaClientExceptionFilter(httpAdapter));

  //Configurar el filtro de excepciones global de dominio
  app.useGlobalFilters(new DominioExceptionFilter());

  // Configuración de la Especificación de Swagger
  const config = new DocumentBuilder()
    .setTitle('API Silverback <3')
    .setDescription(
      'Especificación técnica de los endpoints para auditoría, gestión documental y reportes.',
    )
    .setVersion('1.0')
    .addCookieAuth(
      'sb_access_token',
      {
        type: 'apiKey',
        in: 'cookie',
        name: 'sb_access_token',
        description: 'Cookie HttpOnly con JWT de acceso (TTL 15 min).',
      },
      'cookieAuth',
    )
    .addCookieAuth(
      'sb_refresh_token',
      {
        type: 'apiKey',
        in: 'cookie',
        name: 'sb_refresh_token',
        description:
          'Cookie HttpOnly con Refresh Token opaco rotativo (Path=/api/v1/auth).',
      },
      'refreshCookieAuth',
    )
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Respaldo opcional para clientes no navegador.',
      },
      'bearerAuth',
    )
    .build();

  const document = SwaggerModule.createDocument(app, config, {
    extraModels: [
      ActividadesDirectorioAsignacionJefa,
      ActividadesDirectorioAsignacionContralor,
    ],
  });

  //Habilitación de la interfaz interactiva en http://localhost:3000/api/docs
  SwaggerModule.setup('api/docs', app, document, {
    swaggerOptions: { withCredentials: true },
  });

  //Exportación automática de OpenAPI para Postman
  //Generación de archivo estático en la raíz del backend para ser compartido o importado
  const outputPath = path.resolve(process.cwd(), 'openapi-spec.json');
  fs.writeFileSync(outputPath, JSON.stringify(document, null, 2));

  await app.listen(process.env.PORT ?? 3000);
}
void bootstrap();
