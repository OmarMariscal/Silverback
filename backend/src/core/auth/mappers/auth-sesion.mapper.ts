import { SesionUsuario } from '@core/interfaces/sesion-usuario.interface';
import { EstadoUsuario } from '@domain/personal/estado-usuario.enum';
import { crearActor } from '@domain/roles/actor.factory';
import { Injectable } from '@nestjs/common';
import { AuthSessionResponseDto } from '../dto/response/auth-session.response.dto';
import { CentroResumenDto } from '../dto/response/centro-resumen.dto';
import { UsuarioSesionDto } from '../dto/response/usuario-sesion.dto';
import { UsuarioAuthRecord } from '../interfaces/usuario-auth-record.interface';

@Injectable()
export class AuthSesionMapper {
  toSessionResponseFromRecord(
    usuario: UsuarioAuthRecord,
  ): AuthSessionResponseDto {
    const centro: CentroResumenDto | null = usuario.centro
      ? {
          id: usuario.centro.id,
          clave: usuario.centro.clave,
          nombre: usuario.centro.nombre,
        }
      : null;

    const usuarioDto: UsuarioSesionDto = {
      id: usuario.id,
      nombre_completo: usuario.nombreCompleto,
      correo: usuario.correo,
      rol: usuario.rol,
      estado: usuario.estado,
      perfil_id: usuario.perfilId,
      centro,
      permisos: [...crearActor(usuario.rol).permisos],
    };

    return { usuario: usuarioDto };
  }

  toSessionResponseFromSesion(sesion: SesionUsuario): AuthSessionResponseDto {
    const centro: CentroResumenDto | null =
      sesion.centro_id && sesion.centro_clave && sesion.centro_nombre
        ? {
            id: sesion.centro_id,
            clave: sesion.centro_clave,
            nombre: sesion.centro_nombre,
          }
        : null;

    const usuarioDto: UsuarioSesionDto = {
      id: sesion.usuario_id,
      nombre_completo: sesion.nombre_completo,
      correo: sesion.correo,
      rol: sesion.rol,
      estado: EstadoUsuario.ACTIVO,
      perfil_id: sesion.perfil_id,
      centro,
      permisos: [...sesion.actor.permisos],
    };

    return { usuario: usuarioDto };
  }
}
