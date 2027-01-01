import type { IBitacoraSeguridadPort } from '@core/interfaces/bitacora/bitacora-seguridad-port.interface';
import { BITACORA_SEGURIDAD_TOKEN } from '@core/interfaces/bitacora/bitacora-seguridad-port.interface';
import { TipoEventoSeguridad } from '@core/interfaces/bitacora/tipo-evento-seguridad.enum';
import type { SesionUsuario } from '@core/interfaces/sesion-usuario.interface';
import type { IUnitOfWork } from '@core/interfaces/unit-of-work.interface';
import { UNIT_OF_WORK_TOKEN } from '@core/interfaces/unit-of-work.interface';
import { CodigoDeViolacion } from '@domain/codigos/codigo-violado.enum';
import { RecursoNoEncontradoException } from '@domain/excepciones/recurso-no-encontrado.exception';
import { ReglaNegocioException } from '@domain/excepciones/regla-negocio.exception';
import { TransactionHandle } from '@domain/shared/transaction.interface';
import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  ActualizarCentroRequestDto,
  AsignarJefaCentroRequestDto,
  CrearCentroRequestDto,
} from '../dto/request/centros-gestion.request.dto';
import {
  CentroGestionItemDto,
  CentrosGestionListResponseDto,
} from '../dto/response/centros-gestion.response.dto';
import { PoaDeCentroResponseDto } from '../dto/response/poa-de-centro.response.dto';
import { CentrosResponseMapper } from '../infrastructure/mappers/centros-response.mapper';
import type { ICentrosQueryRepository } from './ports/centros-query.repository.interface';
import { CENTROS_QUERY_REPOSITORY_TOKEN } from './ports/centros-query.repository.interface';
import { GetPoaDeCentroQuery } from './ports/queries/get-poa-de-centro.query';

const CENTRO_GESTION_SELECT = {
  id: true,
  clave: true,
  nombre: true,
  activo: true,
  jefa: {
    select: {
      usuario: { select: { id: true, nombre_completo: true, correo: true } },
    },
  },
  contralor: {
    select: {
      usuario: { select: { id: true, nombre_completo: true, correo: true } },
    },
  },
  _count: {
    select: {
      auditores: { where: { usuario: { estado: 'ACTIVO' as const } } },
    },
  },
} satisfies Prisma.CentroUniversitarioSelect;

type CentroGestionRow = Prisma.CentroUniversitarioGetPayload<{
  select: typeof CENTRO_GESTION_SELECT;
}>;

@Injectable()
export class CentrosService {
  constructor(
    @Inject(CENTROS_QUERY_REPOSITORY_TOKEN)
    private readonly centrosQueryRepository: ICentrosQueryRepository,
    @Inject(UNIT_OF_WORK_TOKEN)
    private readonly unitOfWork: IUnitOfWork,
    @Inject(BITACORA_SEGURIDAD_TOKEN)
    private readonly bitacora: IBitacoraSeguridadPort,
  ) {}

  private mapearCentroGestion(centro: CentroGestionRow): CentroGestionItemDto {
    return {
      id: centro.id,
      clave: centro.clave,
      nombre: centro.nombre,
      activo: centro.activo,
      jefa: centro.jefa?.usuario ?? null,
      contralor_actual: centro.contralor?.usuario ?? null,
      total_auditores: centro._count.auditores,
    };
  }

  private async resolverJefaId(
    client: Prisma.TransactionClient,
    jefaUsuarioId: string | null | undefined,
  ): Promise<string | null> {
    if (!jefaUsuarioId) return null;

    const jefa = await client.jefa.findUnique({
      where: { usuario_id: jefaUsuarioId },
      select: { id: true, usuario: { select: { estado: true } } },
    });

    if (!jefa) {
      throw new ReglaNegocioException(
        `No existe un perfil JEFA activo asociado al usuario '${jefaUsuarioId}'.`,
        CodigoDeViolacion.DATOS_INSUFICIENTES,
      );
    }
    if (jefa.usuario.estado !== 'ACTIVO') {
      throw new ReglaNegocioException(
        `La Jefatura '${jefaUsuarioId}' no se encuentra en estado ACTIVO.`,
        CodigoDeViolacion.DATOS_INSUFICIENTES,
      );
    }

    return jefa.id;
  }

  async getPoaDeCentro(
    query: GetPoaDeCentroQuery,
  ): Promise<PoaDeCentroResponseDto> {
    const { usuarioActual, centroId } = query;
    const anioFiscal = query.anio ?? new Date().getFullYear();

    const poa = await this.centrosQueryRepository.obtenerPoaDeCentro({
      jefaUsuarioId: usuarioActual.usuario_id,
      centroId,
      anioFiscal,
    });

    if (!poa) {
      throw new RecursoNoEncontradoException(
        `POA ${anioFiscal} del centro`,
        centroId,
        usuarioActual.usuario_id,
      );
    }

    return CentrosResponseMapper.toPoaDeCentroDto(poa);
  }

  async listarCentrosGlobal(): Promise<CentrosGestionListResponseDto> {
    const data = await this.centrosQueryRepository.listarCentrosGlobal();
    return { data };
  }

  async crearCentro(
    usuarioActual: SesionUsuario,
    dto: CrearCentroRequestDto,
  ): Promise<CentroGestionItemDto> {
    const nombre = dto.nombre.trim();
    const clave = dto.clave.trim().toUpperCase();

    return this.unitOfWork.ejecutarTransaccion(
      async (tx: TransactionHandle) => {
        const client = tx as Prisma.TransactionClient;

        const existente = await client.centroUniversitario.findFirst({
          where: {
            OR: [
              { clave: { equals: clave, mode: 'insensitive' } },
              { nombre: { equals: nombre, mode: 'insensitive' } },
            ],
          },
          select: { id: true },
        });
        if (existente) {
          throw new ReglaNegocioException(
            `Ya existe un Centro Universitario con la clave '${clave}' o el nombre '${nombre}'.`,
            CodigoDeViolacion.ENTIDAD_REPETIDA,
          );
        }

        const jefaId = await this.resolverJefaId(client, dto.jefa_usuario_id);

        const creado = await client.centroUniversitario.create({
          data: {
            nombre,
            clave,
            jefa_id: jefaId,
            activo: true,
          },
          select: CENTRO_GESTION_SELECT,
        });

        await this.bitacora.registrarEvento(
          {
            evento: TipoEventoSeguridad.CENTRO_CREADO,
            actorUsuarioId: usuarioActual.usuario_id,
            objetivoUsuarioId: dto.jefa_usuario_id ?? null,
            centroId: creado.id,
            detalles: { clave, nombre, jefa_usuario_id: dto.jefa_usuario_id ?? null },
          },
          tx,
        );

        return this.mapearCentroGestion(creado);
      },
    );
  }

  async actualizarCentro(
    usuarioActual: SesionUsuario,
    centroId: string,
    dto: ActualizarCentroRequestDto,
  ): Promise<CentroGestionItemDto> {
    return this.unitOfWork.ejecutarTransaccion(
      async (tx: TransactionHandle) => {
        const client = tx as Prisma.TransactionClient;

        const actual = await client.centroUniversitario.findUnique({
          where: { id: centroId },
          select: { id: true },
        });
        if (!actual) {
          throw new RecursoNoEncontradoException(
            'CentroUniversitario',
            centroId,
            usuarioActual.usuario_id,
          );
        }

        const dataUpdate: Prisma.CentroUniversitarioUpdateInput = {};
        if (dto.nombre !== undefined) dataUpdate.nombre = dto.nombre.trim();
        if (dto.clave !== undefined) dataUpdate.clave = dto.clave.trim().toUpperCase();
        if (dto.activo !== undefined) dataUpdate.activo = dto.activo;

        if (dataUpdate.nombre || dataUpdate.clave) {
          const duplicado = await client.centroUniversitario.findFirst({
            where: {
              id: { not: centroId },
              OR: [
                ...(typeof dataUpdate.clave === 'string'
                  ? [{ clave: { equals: dataUpdate.clave, mode: 'insensitive' as const } }]
                  : []),
                ...(typeof dataUpdate.nombre === 'string'
                  ? [{ nombre: { equals: dataUpdate.nombre, mode: 'insensitive' as const } }]
                  : []),
              ],
            },
            select: { id: true },
          });
          if (duplicado) {
            throw new ReglaNegocioException(
              'Ya existe otro Centro Universitario con la misma clave o nombre.',
              CodigoDeViolacion.ENTIDAD_REPETIDA,
            );
          }
        }

        const actualizado = await client.centroUniversitario.update({
          where: { id: centroId },
          data: dataUpdate,
          select: CENTRO_GESTION_SELECT,
        });

        await this.bitacora.registrarEvento(
          {
            evento: TipoEventoSeguridad.CENTRO_CREADO,
            actorUsuarioId: usuarioActual.usuario_id,
            centroId,
            detalles: {
              accion: 'ACTUALIZAR_CENTRO',
              cambios: {
                ...(dto.nombre !== undefined ? { nombre: dto.nombre.trim() } : {}),
                ...(dto.clave !== undefined ? { clave: dto.clave.trim().toUpperCase() } : {}),
                ...(dto.activo !== undefined ? { activo: dto.activo } : {}),
              },
            },
          },
          tx,
        );

        return this.mapearCentroGestion(actualizado);
      },
    );
  }

  async asignarJefaCentro(
    usuarioActual: SesionUsuario,
    centroId: string,
    dto: AsignarJefaCentroRequestDto,
  ): Promise<CentroGestionItemDto> {
    return this.unitOfWork.ejecutarTransaccion(
      async (tx: TransactionHandle) => {
        const client = tx as Prisma.TransactionClient;

        const actual = await client.centroUniversitario.findUnique({
          where: { id: centroId },
          select: { id: true, jefa_id: true },
        });
        if (!actual) {
          throw new RecursoNoEncontradoException(
            'CentroUniversitario',
            centroId,
            usuarioActual.usuario_id,
          );
        }

        const jefaId = await this.resolverJefaId(client, dto.jefa_usuario_id);

        const actualizado = await client.centroUniversitario.update({
          where: { id: centroId },
          data: { jefa_id: jefaId },
          select: CENTRO_GESTION_SELECT,
        });

        await this.bitacora.registrarEvento(
          {
            evento: TipoEventoSeguridad.CENTRO_JEFA_ASIGNADA,
            actorUsuarioId: usuarioActual.usuario_id,
            objetivoUsuarioId: dto.jefa_usuario_id ?? null,
            centroId,
            detalles: {
              jefa_id_anterior: actual.jefa_id,
              jefa_id_nueva: jefaId,
              jefa_usuario_id: dto.jefa_usuario_id ?? null,
            },
          },
          tx,
        );

        return this.mapearCentroGestion(actualizado);
      },
    );
  }
}