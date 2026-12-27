import { ALLOW_WITHOUT_CENTER_KEY } from '@core/decorators/allow-without-center.decorator';
import { SesionUsuario } from '@core/interfaces/sesion-usuario.interface';
import { PrismaService } from '@database/prisma.service';
import { CodigoDeViolacion } from '@domain/codigos/codigo-violado.enum';
import { ReglaNegocioException } from '@domain/excepciones/regla-negocio.exception';
import { EstadoUsuario } from '@domain/personal/estado-usuario.enum';
import { crearActor } from '@domain/roles/actor.factory';
import { Roles } from '@domain/roles/roles.enum';
import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { AccessTokenPayload } from '../auth/interfaces/access-token-payload.interface';
import { CentroAuthResumen } from '../auth/interfaces/centro-auth-resumen.interface';
import {
  COOKIE_ACCESS_TOKEN,
  esMetodoMutante,
  extraerCookie,
  extraerTokenBearer,
  validarHeaderCsrf,
} from '../auth/utils/auth-cookies.util';
import {
  MAPA_ESTADO_USUARIO_PRISMA_A_DOMINIO,
  MAPA_ROL_PRISMA_A_DOMINIO,
} from '../auth/utils/auth-enums.util';

interface AuthenticatedRequest extends Request {
  user?: SesionUsuario;
}

const MENSAJE_TOKEN_INVALIDO = 'Token de acceso inválido o expirado.';
const MENSAJE_SESION_REVOCADA =
  'Tu sesión ha expirado o fue revocada. Inicia sesión nuevamente.';
const MENSAJE_CUENTA_INACTIVA =
  'Tu cuenta se encuentra inhabilitada. Contacta a la Jefatura de Auditoría.';

function esPayloadValido(valor: unknown): valor is AccessTokenPayload {
  if (!valor || typeof valor !== 'object') {
    return false;
  }

  const candidate = valor as Record<string, unknown>;
  const subValido =
    typeof candidate.sub === 'string' && candidate.sub.trim().length > 0;
  const tvValido =
    typeof candidate.tv === 'number' && Number.isInteger(candidate.tv);
  const sidValido =
    candidate.sid === undefined ||
    candidate.sid === null ||
    (typeof candidate.sid === 'string' && candidate.sid.trim().length > 0);

  return subValido && tvValido && sidValido;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    const cookieToken = extraerCookie(request, COOKIE_ACCESS_TOKEN);
    let token: string | null = null;
    let origen: 'COOKIE' | 'BEARER' | null = null;

    if (cookieToken) {
      token = cookieToken;
      origen = 'COOKIE';
    } else {
      const bearerToken = extraerTokenBearer(request);
      if (bearerToken) {
        token = bearerToken;
        origen = 'BEARER';
      }
    }

    if (!token || !origen) {
      throw new ReglaNegocioException(
        'No se proporcionó un token de autenticación válido.',
        CodigoDeViolacion.TOKEN_INVALIDO_O_EXPIRADO,
      );
    }

    if (origen === 'COOKIE' && esMetodoMutante(request.method)) {
      validarHeaderCsrf(request);
    }

    const secret = this.configService
      .get<string>('JWT_ACCESS_SECRET', '')
      .trim();
    if (!secret) {
      throw new ReglaNegocioException(
        MENSAJE_TOKEN_INVALIDO,
        CodigoDeViolacion.TOKEN_INVALIDO_O_EXPIRADO,
      );
    }

    let payloadVerificado: unknown;
    try {
      payloadVerificado = await this.jwtService.verifyAsync<AccessTokenPayload>(
        token,
        { secret },
      );
    } catch {
      throw new ReglaNegocioException(
        MENSAJE_TOKEN_INVALIDO,
        CodigoDeViolacion.TOKEN_INVALIDO_O_EXPIRADO,
      );
    }

    if (!esPayloadValido(payloadVerificado)) {
      throw new ReglaNegocioException(
        MENSAJE_TOKEN_INVALIDO,
        CodigoDeViolacion.TOKEN_INVALIDO_O_EXPIRADO,
      );
    }

    const sesionId =
      typeof payloadVerificado.sid === 'string' ? payloadVerificado.sid : null;

    const usuario = await this.prisma.usuario.findUnique({
      where: { id: payloadVerificado.sub },
      select: {
        id: true,
        correo: true,
        nombre_completo: true,
        rol: true,
        estado: true,
        token_version: true,
        jefa: { select: { id: true } },
        contralor: {
          select: {
            id: true,
            centro_id: true,
            centro: { select: { id: true, clave: true, nombre: true } },
          },
        },
        auditor: {
          select: {
            id: true,
            centro_id: true,
            centro: { select: { id: true, clave: true, nombre: true } },
          },
        },
        ...(sesionId
          ? {
              sesiones: {
                where: { id: sesionId },
                select: { id: true, revocado_en: true, expira_en: true },
                take: 1,
              },
            }
          : {}),
      },
    });

    if (!usuario) {
      throw new ReglaNegocioException(
        MENSAJE_TOKEN_INVALIDO,
        CodigoDeViolacion.TOKEN_INVALIDO_O_EXPIRADO,
      );
    }

    const estadoDominio = MAPA_ESTADO_USUARIO_PRISMA_A_DOMINIO[usuario.estado];
    if (estadoDominio !== EstadoUsuario.ACTIVO) {
      throw new ReglaNegocioException(
        MENSAJE_CUENTA_INACTIVA,
        CodigoDeViolacion.CUENTA_INACTIVA,
      );
    }

    if (usuario.token_version !== payloadVerificado.tv) {
      throw new ReglaNegocioException(
        MENSAJE_SESION_REVOCADA,
        CodigoDeViolacion.SESION_REVOCADA,
      );
    }

    if (sesionId) {
      const sesionDb = usuario.sesiones?.[0];
      if (!sesionDb || sesionDb.revocado_en !== null) {
        throw new ReglaNegocioException(
          MENSAJE_SESION_REVOCADA,
          CodigoDeViolacion.SESION_REVOCADA,
        );
      }

      if (sesionDb.expira_en.getTime() <= Date.now()) {
        throw new ReglaNegocioException(
          MENSAJE_TOKEN_INVALIDO,
          CodigoDeViolacion.TOKEN_INVALIDO_O_EXPIRADO,
        );
      }
    }

    const rolDominio = MAPA_ROL_PRISMA_A_DOMINIO[usuario.rol];
    let perfilId: string | null = null;
    let centro: CentroAuthResumen | null = null;

    if (rolDominio === Roles.JEFA) {
      perfilId = usuario.jefa?.id ?? null;
    } else if (rolDominio === Roles.CONTRALOR) {
      perfilId = usuario.contralor?.id ?? null;
      centro = usuario.contralor?.centro ?? null;
    } else if (rolDominio === Roles.AUDITOR) {
      perfilId = usuario.auditor?.id ?? null;
      centro = usuario.auditor?.centro ?? null;
    }

    const requiereCentro =
      rolDominio === Roles.CONTRALOR || rolDominio === Roles.AUDITOR;
    if (requiereCentro && centro === null) {
      const allowWithoutCenter = this.reflector.getAllAndOverride<boolean>(
        ALLOW_WITHOUT_CENTER_KEY,
        [context.getHandler(), context.getClass()],
      );

      if (!allowWithoutCenter) {
        throw new ReglaNegocioException(
          'Tu cuenta no tiene un Centro Universitario asignado actualmente.',
          CodigoDeViolacion.SIN_CENTRO_ASIGNADO,
        );
      }
    }

    const sesionHidratada: SesionUsuario = {
      usuario_id: usuario.id,
      correo: usuario.correo,
      nombre_completo: usuario.nombre_completo,
      rol: rolDominio,
      centro_id: centro?.id ?? null,
      centro_clave: centro?.clave ?? null,
      centro_nombre: centro?.nombre ?? null,
      perfil_id: perfilId,
      token_version: usuario.token_version,
      sesion_id: sesionId,
      actor: crearActor(rolDominio),
    };

    request.user = sesionHidratada;
    return true;
  }
}
