import { PrismaModule } from '@database/prisma.module';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthThrottlerGuard } from './guards/auth-throttler.guard';
import { AUTH_USUARIO_REPOSITORY_TOKEN } from './interfaces/auth-usuario-repository.interface';
import { INVITACION_AUTH_REPOSITORY_TOKEN } from './interfaces/invitacion-auth-repository.interface';
import { SESION_USUARIO_REPOSITORY_TOKEN } from './interfaces/sesion-usuario-repository.interface';
import { TOKEN_RECUPERACION_REPOSITORY_TOKEN } from './interfaces/token-recuperacion-repository.interface';
import { AuthSesionMapper } from './mappers/auth-sesion.mapper';
import { PrismaAuthUsuarioRepository } from './repositories/prisma-auth-usuario.repository';
import { PrismaInvitacionAuthRepository } from './repositories/prisma-invitacion-auth.repository';
import { PrismaSesionUsuarioRepository } from './repositories/prisma-sesion-usuario.repository';
import { PrismaTokenRecuperacionRepository } from './repositories/prisma-token-recuperacion.repository';
import { cargarAuthConfig } from './utils/auth-cookies.util';

@Module({
  imports: [
    PrismaModule,
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const config = cargarAuthConfig(configService);
        return {
          secret: config.jwtAccessSecret,
          signOptions: {
            expiresIn: config.jwtAccessExpiresInSeconds,
          },
        };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    AuthSesionMapper,
    AuthThrottlerGuard,
    {
      provide: AUTH_USUARIO_REPOSITORY_TOKEN,
      useClass: PrismaAuthUsuarioRepository,
    },
    {
      provide: SESION_USUARIO_REPOSITORY_TOKEN,
      useClass: PrismaSesionUsuarioRepository,
    },
    {
      provide: TOKEN_RECUPERACION_REPOSITORY_TOKEN,
      useClass: PrismaTokenRecuperacionRepository,
    },
    {
      provide: INVITACION_AUTH_REPOSITORY_TOKEN,
      useClass: PrismaInvitacionAuthRepository,
    },
  ],
  exports: [AuthService],
})
export class AuthModule {}
