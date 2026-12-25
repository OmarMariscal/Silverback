import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { crearActor } from '@domain/roles/actor.factory';
import { JwtPayloadDto } from '../auth/dto/jwt-payload.dto';
import { ContextoSeguridadUsuario } from '../interfaces/contexto-seguridad-usuario.interface';
import { SesionUsuario } from '../interfaces/sesion-usuario.interface';

function esSesionHidratada(
  user: SesionUsuario | JwtPayloadDto,
): user is SesionUsuario {
  return (
    'correo' in user &&
    typeof user.correo === 'string' &&
    'token_version' in user &&
    typeof user.token_version === 'number' &&
    'actor' in user &&
    user.actor !== null &&
    typeof user.actor === 'object'
  );
}

/**
 * Proyecta una SesionUsuario hacia el contexto mínimo requerido por ScopeSeguridadPrisma.
 */
export function toContextoSeguridad(
  sesion: SesionUsuario,
): ContextoSeguridadUsuario {
  return {
    usuarioId: sesion.usuario_id,
    rol: sesion.rol,
    centroId: sesion.centro_id,
    perfilId: sesion.perfil_id,
  };
}

export const UsuarioActual = createParamDecorator(
  (data: keyof SesionUsuario | undefined, ctx: ExecutionContext) => {
    const request = ctx
      .switchToHttp()
      .getRequest<{ user?: SesionUsuario | JwtPayloadDto }>();
    const rawUser = request.user;

    if (!rawUser) return null;

    const sesionCompleta: SesionUsuario = esSesionHidratada(rawUser)
      ? rawUser
      : {
          usuario_id: rawUser.usuario_id,
          correo: '',
          nombre_completo: '',
          rol: rawUser.rol,
          centro_id: rawUser.centro_id ?? null,
          centro_clave: null,
          centro_nombre: null,
          perfil_id: rawUser.perfil_id ?? null,
          token_version: 0,
          sesion_id: null,
          actor: crearActor(rawUser.rol, rawUser.permisos),
        };

    return data ? sesionCompleta[data] : sesionCompleta;
  },
);
