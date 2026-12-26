import { Injectable } from '@nestjs/common';
import { CentroPersonalRecord } from '../../application/ports/centro-personal-record.interface';
import { HistorialCentrosRecord } from '../../application/ports/historial-centros-record.interface';
import { InvitacionPersonalRecord } from '../../application/ports/invitacion-personal-record.interface';
import { UsuarioInhabilitadoRecord } from '../../application/ports/usuario-inhabilitado-record.interface';
import { UsuarioSinCentroRecord } from '../../application/ports/usuario-sin-centro-record.interface';
import { HistorialCentrosResponseDto } from '../../dto/response/historial-centros.response.dto';
import { InvitacionItemDto } from '../../dto/response/invitacion-item.dto';
import { PersonalResumenResponseDto } from '../../dto/response/personal-resumen.response.dto';

@Injectable()
export class PersonalResponseMapper {
  toResumenResponse(
    centros: CentroPersonalRecord[],
    usuariosSinCentro: UsuarioSinCentroRecord[],
    usuariosInhabilitados: UsuarioInhabilitadoRecord[],
    invitacionesPendientes: number,
  ): PersonalResumenResponseDto {
    const centrosConTitular = centros.filter(
      (centro) => centro.contralorActual !== null,
    ).length;

    return {
      kpis: {
        total_centros: centros.length,
        centros_con_titular: centrosConTitular,
        centros_vacantes: centros.length - centrosConTitular,
        invitaciones_pendientes: invitacionesPendientes,
        usuarios_sin_centro: usuariosSinCentro.length,
        usuarios_inhabilitados: usuariosInhabilitados.length,
        permite_intercambio: centrosConTitular >= 2,
      },
      centros: centros.map((centro) => ({
        id: centro.id,
        clave: centro.clave,
        nombre: centro.nombre,
        contralor_actual: centro.contralorActual
          ? {
              usuario_id: centro.contralorActual.usuarioId,
              nombre_completo: centro.contralorActual.nombreCompleto,
              correo: centro.contralorActual.correo,
              fecha_asignacion: centro.contralorActual.fechaAsignacion
                ? centro.contralorActual.fechaAsignacion.toISOString()
                : null,
            }
          : null,
        auditores: centro.auditores.map((auditor) => ({
          usuario_id: auditor.usuarioId,
          nombre_completo: auditor.nombreCompleto,
          correo: auditor.correo,
          fecha_asignacion: auditor.fechaAsignacion
            ? auditor.fechaAsignacion.toISOString()
            : null,
        })),
      })),
      usuarios_sin_centro: usuariosSinCentro.map((usuario) => ({
        usuario_id: usuario.usuarioId,
        nombre_completo: usuario.nombreCompleto,
        correo: usuario.correo,
        rol: usuario.rol,
        ultimo_centro_clave: usuario.ultimoCentroClave,
        fecha_salida: usuario.fechaSalida
          ? usuario.fechaSalida.toISOString()
          : null,
      })),
      usuarios_inhabilitados: usuariosInhabilitados.map((usuario) => ({
        usuario_id: usuario.usuarioId,
        nombre_completo: usuario.nombreCompleto,
        correo: usuario.correo,
        rol: usuario.rol,
        fecha_baja: usuario.fechaBaja ? usuario.fechaBaja.toISOString() : null,
        motivo_baja: usuario.motivoBaja,
      })),
    };
  }

  toInvitacionItemDto(record: InvitacionPersonalRecord): InvitacionItemDto {
    return {
      id: record.entity.getId(),
      nombre_completo: record.entity.getNombreCompleto(),
      correo: record.entity.getCorreo(),
      rol: record.entity.getRol(),
      centro: record.centro,
      estado: record.entity.getEstado(),
      fecha_creacion: record.entity.getFechaCreacion().toISOString(),
      expira_en: record.entity.getExpiraEn().toISOString(),
    };
  }

  toHistorialCentrosResponse(
    record: HistorialCentrosRecord,
  ): HistorialCentrosResponseDto {
    return {
      usuario: {
        id: record.usuario.id,
        nombre_completo: record.usuario.nombreCompleto,
      },
      historial: record.historial.map((item) => ({
        id: item.id,
        centro: item.centro,
        rol: item.rol,
        fecha_inicio: item.fechaInicio.toISOString(),
        fecha_fin: item.fechaFin ? item.fechaFin.toISOString() : null,
        motivo: item.motivo,
        asignado_por: item.asignadoPor
          ? {
              id: item.asignadoPor.id,
              nombre_completo: item.asignadoPor.nombreCompleto,
            }
          : null,
      })),
    };
  }
}
