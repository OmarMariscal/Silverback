import {
  MAPA_ESTADO_USUARIO_PRISMA_A_DOMINIO,
  MAPA_ROL_PRISMA_A_DOMINIO,
} from '@core/auth/utils/auth-enums.util';
import { ContextoSeguridadUsuario } from '@core/interfaces/contexto-seguridad-usuario.interface';
import { PrismaService } from '@database/prisma.service';
import { ScopeSeguridadPrisma } from '@database/scope-seguridad.prisma';
import { EstadoInvitacion } from '@domain/personal/estado-invitacion.enum';
import { InvitacionEntity } from '@domain/personal/invitacion.entity';
import { Roles } from '@domain/roles/roles.enum';
import { TransactionHandle } from '@domain/shared/transaction.interface';
import { Injectable } from '@nestjs/common';
import {
  EstadoInvitacion as PrismaEstadoInvitacion,
  EstadoUsuario as PrismaEstadoUsuario,
  Prisma,
  RolUsuario,
} from '@prisma/client';
import { CentroDestinoRecord } from '../../application/ports/centro-destino-record.interface';
import { CentroPersonalRecord } from '../../application/ports/centro-personal-record.interface';
import { HistorialAdscripcionRecord } from '../../application/ports/historial-adscripcion-record.interface';
import { InvitacionPersonalRecord } from '../../application/ports/invitacion-personal-record.interface';
import { IPersonalQueryRepository } from '../../application/ports/personal-query-repository.interface';
import { UsuarioGestionRecord } from '../../application/ports/usuario-gestion-record.interface';
import { UsuarioInhabilitadoRecord } from '../../application/ports/usuario-inhabilitado-record.interface';
import { UsuarioSinCentroRecord } from '../../application/ports/usuario-sin-centro-record.interface';
import {
  MAPA_ESTADO_INVITACION_DOMINIO_A_PRISMA,
  MAPA_ESTADO_INVITACION_PRISMA_A_DOMINIO,
} from '../utils/personal-enums.util';

const SELECT_INVITACION_PERSONAL = {
  id: true,
  correo: true,
  nombre_completo: true,
  rol: true,
  centro_id: true,
  estado: true,
  token_hash: true,
  expira_en: true,
  invitado_por_usuario_id: true,
  usuario_creado_id: true,
  fecha_creacion: true,
  fecha_aceptacion: true,
  fecha_revocacion: true,
  centro: {
    select: {
      id: true,
      clave: true,
      nombre: true,
      jefa: {
        select: {
          usuario_id: true,
        },
      },
    },
  },
} satisfies Prisma.InvitacionUsuarioSelect;

type InvitacionPersonalPrismaRow = Prisma.InvitacionUsuarioGetPayload<{
  select: typeof SELECT_INVITACION_PERSONAL;
}>;

const SELECT_USUARIO_GESTION = {
  id: true,
  nombre_completo: true,
  correo: true,
  rol: true,
  estado: true,
  fecha_baja: true,
  motivo_baja: true,
  contralor: {
    select: {
      id: true,
      centro: {
        select: {
          id: true,
          clave: true,
          nombre: true,
          activo: true,
          jefa: { select: { usuario_id: true } },
        },
      },
    },
  },
  auditor: {
    select: {
      id: true,
      centro: {
        select: {
          id: true,
          clave: true,
          nombre: true,
          activo: true,
          jefa: { select: { usuario_id: true } },
        },
      },
    },
  },
  invitacion_origen: {
    select: {
      invitado_por_usuario_id: true,
    },
  },
} satisfies Prisma.UsuarioSelect;

type UsuarioGestionPrismaRow = Prisma.UsuarioGetPayload<{
  select: typeof SELECT_USUARIO_GESTION;
}>;

@Injectable()
export class PrismaPersonalQueryRepository implements IPersonalQueryRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scopeSeguridad: ScopeSeguridadPrisma,
  ) {}

  private obtenerCliente(
    tx?: TransactionHandle,
  ): Prisma.TransactionClient | PrismaService {
    return (tx as Prisma.TransactionClient | undefined) ?? this.prisma;
  }

  private async construirWhereBasePersonal(
    ctx: ContextoSeguridadUsuario,
  ): Promise<Prisma.UsuarioWhereInput> {
    if (ctx.rol === Roles.JEFA) {
      return this.scopeSeguridad.wherePersonalDeJefa(ctx.usuarioId);
    }

    return {
      rol: { in: [RolUsuario.CONTRALOR, RolUsuario.AUDITOR] },
    };
  }

  private construirWhereInvitaciones(
    ctx: ContextoSeguridadUsuario,
    estado: PrismaEstadoInvitacion,
  ): Prisma.InvitacionUsuarioWhereInput {
    if (ctx.rol === Roles.JEFA) {
      return {
        estado,
        rol: { in: [RolUsuario.CONTRALOR, RolUsuario.AUDITOR] },
        OR: [
          { centro: { jefa: { usuario_id: ctx.usuarioId } } },
          { centro_id: null, invitado_por_usuario_id: ctx.usuarioId },
        ],
      };
    }

    return { estado };
  }

  private mapearInvitacion(
    row: InvitacionPersonalPrismaRow,
  ): InvitacionPersonalRecord {
    const entity = new InvitacionEntity(
      row.id,
      row.correo,
      row.nombre_completo,
      MAPA_ROL_PRISMA_A_DOMINIO[row.rol],
      row.centro_id,
      MAPA_ESTADO_INVITACION_PRISMA_A_DOMINIO[row.estado],
      row.token_hash,
      row.expira_en,
      row.invitado_por_usuario_id,
      row.usuario_creado_id,
      row.fecha_creacion,
      row.fecha_aceptacion,
      row.fecha_revocacion,
    );

    return {
      entity,
      centro: row.centro
        ? {
            id: row.centro.id,
            clave: row.centro.clave,
            nombre: row.centro.nombre,
          }
        : null,
      centroJefaUsuarioId: row.centro?.jefa?.usuario_id ?? null,
    };
  }

  private mapearUsuarioGestion(
    row: UsuarioGestionPrismaRow,
  ): UsuarioGestionRecord {
    const rol = MAPA_ROL_PRISMA_A_DOMINIO[row.rol];
    const perfil =
      rol === Roles.CONTRALOR
        ? row.contralor
        : rol === Roles.AUDITOR
          ? row.auditor
          : null;

    return {
      id: row.id,
      nombreCompleto: row.nombre_completo,
      correo: row.correo,
      rol,
      estado: MAPA_ESTADO_USUARIO_PRISMA_A_DOMINIO[row.estado],
      fechaBaja: row.fecha_baja,
      motivoBaja: row.motivo_baja,
      perfilId: perfil?.id ?? null,
      centro: perfil?.centro
        ? {
            id: perfil.centro.id,
            clave: perfil.centro.clave,
            nombre: perfil.centro.nombre,
          }
        : null,
      centroActivo: perfil?.centro ? perfil.centro.activo : null,
      centroJefaUsuarioId: perfil?.centro?.jefa?.usuario_id ?? null,
      invitacionOrigenInvitadoPorUsuarioId:
        row.invitacion_origen?.invitado_por_usuario_id ?? null,
    };
  }

  async obtenerCentrosActivosResumen(
    ctx: ContextoSeguridadUsuario,
  ): Promise<CentroPersonalRecord[]> {
    const rows = await this.prisma.centroUniversitario.findMany({
      where: {
        ...this.scopeSeguridad.whereCentroPermitido(ctx),
        activo: true,
      },
      orderBy: { clave: 'asc' },
      select: {
        id: true,
        clave: true,
        nombre: true,
        contralor: {
          select: {
            usuario: {
              select: {
                id: true,
                nombre_completo: true,
                correo: true,
                estado: true,
                historial_centros: {
                  where: { fecha_fin: null },
                  orderBy: [{ fecha_inicio: 'desc' }, { id: 'desc' }],
                  select: { centro_id: true, fecha_inicio: true },
                },
              },
            },
          },
        },
        auditores: {
          where: { usuario: { estado: PrismaEstadoUsuario.ACTIVO } },
          orderBy: { usuario: { nombre_completo: 'asc' } },
          select: {
            usuario: {
              select: {
                id: true,
                nombre_completo: true,
                correo: true,
                historial_centros: {
                  where: { fecha_fin: null },
                  orderBy: [{ fecha_inicio: 'desc' }, { id: 'desc' }],
                  select: { centro_id: true, fecha_inicio: true },
                },
              },
            },
          },
        },
      },
    });

    return rows.map((row) => {
      const contralorUsuario = row.contralor?.usuario;
      const contralorActivo =
        contralorUsuario &&
        contralorUsuario.estado === PrismaEstadoUsuario.ACTIVO
          ? contralorUsuario
          : null;

      return {
        id: row.id,
        clave: row.clave,
        nombre: row.nombre,
        contralorActual: contralorActivo
          ? {
              usuarioId: contralorActivo.id,
              nombreCompleto: contralorActivo.nombre_completo,
              correo: contralorActivo.correo,
              fechaAsignacion:
                contralorActivo.historial_centros.find(
                  (h) => h.centro_id === row.id,
                )?.fecha_inicio ?? null,
            }
          : null,
        auditores: row.auditores.map((auditorRow) => ({
          usuarioId: auditorRow.usuario.id,
          nombreCompleto: auditorRow.usuario.nombre_completo,
          correo: auditorRow.usuario.correo,
          fechaAsignacion:
            auditorRow.usuario.historial_centros.find(
              (h) => h.centro_id === row.id,
            )?.fecha_inicio ?? null,
        })),
      };
    });
  }

  async obtenerUsuariosSinCentroResumen(
    ctx: ContextoSeguridadUsuario,
  ): Promise<UsuarioSinCentroRecord[]> {
    const baseWhere = await this.construirWhereBasePersonal(ctx);

    const rows = await this.prisma.usuario.findMany({
      where: {
        AND: [
          baseWhere,
          { estado: PrismaEstadoUsuario.ACTIVO },
          {
            OR: [
              { rol: RolUsuario.CONTRALOR, contralor: { centro_id: null } },
              { rol: RolUsuario.AUDITOR, auditor: { centro_id: null } },
            ],
          },
        ],
      },
      orderBy: { nombre_completo: 'asc' },
      select: {
        id: true,
        nombre_completo: true,
        correo: true,
        rol: true,
        historial_centros: {
          where: { fecha_fin: { not: null } },
          orderBy: [
            { fecha_fin: 'desc' },
            { fecha_inicio: 'desc' },
            { id: 'desc' },
          ],
          take: 1,
          select: {
            fecha_fin: true,
            centro: { select: { clave: true } },
          },
        },
      },
    });

    return rows.map((row) => {
      const ultimoCerrado = row.historial_centros[0] ?? null;
      return {
        usuarioId: row.id,
        nombreCompleto: row.nombre_completo,
        correo: row.correo,
        rol: MAPA_ROL_PRISMA_A_DOMINIO[row.rol],
        ultimoCentroClave: ultimoCerrado?.centro.clave ?? null,
        fechaSalida: ultimoCerrado?.fecha_fin ?? null,
      };
    });
  }

  async obtenerUsuariosInhabilitadosResumen(
    ctx: ContextoSeguridadUsuario,
  ): Promise<UsuarioInhabilitadoRecord[]> {
    const baseWhere = await this.construirWhereBasePersonal(ctx);

    const rows = await this.prisma.usuario.findMany({
      where: {
        AND: [baseWhere, { estado: PrismaEstadoUsuario.INACTIVO }],
      },
      orderBy: [{ fecha_baja: 'desc' }, { nombre_completo: 'asc' }],
      select: {
        id: true,
        nombre_completo: true,
        correo: true,
        rol: true,
        fecha_baja: true,
        motivo_baja: true,
      },
    });

    return rows.map((row) => ({
      usuarioId: row.id,
      nombreCompleto: row.nombre_completo,
      correo: row.correo,
      rol: MAPA_ROL_PRISMA_A_DOMINIO[row.rol],
      fechaBaja: row.fecha_baja,
      motivoBaja: row.motivo_baja,
    }));
  }

  async contarInvitacionesPendientes(
    ctx: ContextoSeguridadUsuario,
  ): Promise<number> {
    return this.prisma.invitacionUsuario.count({
      where: this.construirWhereInvitaciones(
        ctx,
        PrismaEstadoInvitacion.PENDIENTE,
      ),
    });
  }

  async listarInvitaciones(
    ctx: ContextoSeguridadUsuario,
    estado: EstadoInvitacion,
  ): Promise<InvitacionPersonalRecord[]> {
    const rows = await this.prisma.invitacionUsuario.findMany({
      where: this.construirWhereInvitaciones(
        ctx,
        MAPA_ESTADO_INVITACION_DOMINIO_A_PRISMA[estado],
      ),
      orderBy: { fecha_creacion: 'desc' },
      select: SELECT_INVITACION_PERSONAL,
    });

    return rows.map((row) => this.mapearInvitacion(row));
  }

  async buscarInvitacionPorId(
    invitacionId: string,
    tx?: TransactionHandle,
  ): Promise<InvitacionPersonalRecord | null> {
    const row = await this.obtenerCliente(tx).invitacionUsuario.findUnique({
      where: { id: invitacionId },
      select: SELECT_INVITACION_PERSONAL,
    });

    return row ? this.mapearInvitacion(row) : null;
  }

  async existeInvitacionPendientePorCorreo(
    correo: string,
    tx?: TransactionHandle,
  ): Promise<boolean> {
    const row = await this.obtenerCliente(tx).invitacionUsuario.findFirst({
      where: {
        correo,
        estado: PrismaEstadoInvitacion.PENDIENTE,
      },
      select: { id: true },
    });

    return row !== null;
  }

  async buscarCentroDestinoPorId(
    centroId: string,
    tx?: TransactionHandle,
  ): Promise<CentroDestinoRecord | null> {
    const row = await this.obtenerCliente(tx).centroUniversitario.findUnique({
      where: { id: centroId },
      select: {
        id: true,
        clave: true,
        nombre: true,
        activo: true,
        jefa: { select: { usuario_id: true } },
        contralor: {
          select: {
            usuario: {
              select: {
                id: true,
                nombre_completo: true,
                estado: true,
              },
            },
          },
        },
      },
    });

    if (!row) {
      return null;
    }

    const contralorUsuario = row.contralor?.usuario;
    const contralorActivo =
      contralorUsuario && contralorUsuario.estado === PrismaEstadoUsuario.ACTIVO
        ? contralorUsuario
        : null;

    return {
      id: row.id,
      clave: row.clave,
      nombre: row.nombre,
      activo: row.activo,
      jefaUsuarioId: row.jefa?.usuario_id ?? null,
      contralorActivoUsuarioId: contralorActivo?.id ?? null,
      contralorActivoNombre: contralorActivo?.nombre_completo ?? null,
    };
  }

  async buscarUsuarioPorCorreo(
    correo: string,
    tx?: TransactionHandle,
  ): Promise<UsuarioGestionRecord | null> {
    const row = await this.obtenerCliente(tx).usuario.findUnique({
      where: { correo },
      select: SELECT_USUARIO_GESTION,
    });

    return row ? this.mapearUsuarioGestion(row) : null;
  }

  async buscarUsuarioPorId(
    usuarioId: string,
    tx?: TransactionHandle,
  ): Promise<UsuarioGestionRecord | null> {
    const row = await this.obtenerCliente(tx).usuario.findUnique({
      where: { id: usuarioId },
      select: SELECT_USUARIO_GESTION,
    });

    return row ? this.mapearUsuarioGestion(row) : null;
  }

  async obtenerJefaUsuarioIdDeUltimoHistorial(
    usuarioId: string,
    tx?: TransactionHandle,
  ): Promise<{ tieneHistorial: boolean; jefaUsuarioId: string | null }> {
    const fila = await this.obtenerCliente(
      tx,
    ).historialAsignacionCentro.findFirst({
      where: { usuario_id: usuarioId },
      orderBy: [
        { fecha_fin: { sort: 'desc', nulls: 'first' } },
        { fecha_inicio: 'desc' },
        { id: 'desc' },
      ],
      select: {
        centro: {
          select: {
            jefa: { select: { usuario_id: true } },
          },
        },
      },
    });

    return {
      tieneHistorial: fila !== null,
      jefaUsuarioId: fila?.centro.jefa?.usuario_id ?? null,
    };
  }

  async obtenerHistorialCentrosDeUsuario(
    usuarioId: string,
  ): Promise<HistorialAdscripcionRecord[]> {
    const rows = await this.prisma.historialAsignacionCentro.findMany({
      where: { usuario_id: usuarioId },
      orderBy: [{ fecha_inicio: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
        rol: true,
        fecha_inicio: true,
        fecha_fin: true,
        motivo: true,
        centro: {
          select: {
            id: true,
            clave: true,
            nombre: true,
          },
        },
        asignado_por: {
          select: {
            id: true,
            nombre_completo: true,
          },
        },
      },
    });

    return rows.map((row) => ({
      id: row.id,
      centro: row.centro,
      rol: MAPA_ROL_PRISMA_A_DOMINIO[row.rol],
      fechaInicio: row.fecha_inicio,
      fechaFin: row.fecha_fin,
      motivo: row.motivo,
      asignadoPor: row.asignado_por
        ? {
            id: row.asignado_por.id,
            nombreCompleto: row.asignado_por.nombre_completo,
          }
        : null,
    }));
  }
}
