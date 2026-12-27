import { TipoEventoSeguridad } from '@core/interfaces/bitacora/tipo-evento-seguridad.enum';
import { PrismaService } from '@database/prisma.service';
import { TransactionHandle } from '@domain/shared/transaction.interface';
import {
  Prisma,
  TipoEventoSeguridad as PrismaTipoEventoSeguridad,
} from '@prisma/client';
import { PrismaBitacoraSeguridadRepository } from './prisma-bitacora-seguridad.repository';

describe('PrismaBitacoraSeguridadRepository', () => {
  let prismaCreateMock: jest.Mock;
  let txCreateMock: jest.Mock;
  let repository: PrismaBitacoraSeguridadRepository;
  let txHandle: TransactionHandle;

  beforeEach(() => {
    prismaCreateMock = jest.fn().mockResolvedValue(undefined);
    txCreateMock = jest.fn().mockResolvedValue(undefined);

    const prismaMock = {
      bitacoraSeguridad: { create: prismaCreateMock },
    } as unknown as PrismaService;

    txHandle = {
      bitacoraSeguridad: { create: txCreateMock },
    };

    repository = new PrismaBitacoraSeguridadRepository(prismaMock);
  });

  it('persiste el evento en PrismaService cuando no se recibe transacción', async () => {
    await repository.registrarEvento({
      evento: TipoEventoSeguridad.LOGIN_EXITOSO,
      actorUsuarioId: 'actor-1',
      ipOrigen: '127.0.0.1',
      userAgent: 'Jest',
    });

    expect(prismaCreateMock).toHaveBeenCalledWith({
      data: {
        evento: PrismaTipoEventoSeguridad.LOGIN_EXITOSO,
        actor_usuario_id: 'actor-1',
        objetivo_usuario_id: null,
        centro_id: null,
        ip_origen: '127.0.0.1',
        user_agent: 'Jest',
      },
    });
    expect(txCreateMock).not.toHaveBeenCalled();
  });

  it('participa en la transacción UnitOfWork cuando se recibe tx', async () => {
    await repository.registrarEvento(
      {
        evento: TipoEventoSeguridad.CONTRALORES_INTERCAMBIADOS,
        actorUsuarioId: 'jefa-1',
        objetivoUsuarioId: 'contralor-a',
        centroId: 'centro-b',
        detalles: { centro_a: 'centro-a', centro_b: 'centro-b' },
      },
      txHandle,
    );

    expect(txCreateMock).toHaveBeenCalledWith({
      data: {
        evento: PrismaTipoEventoSeguridad.CONTRALORES_INTERCAMBIADOS,
        actor_usuario_id: 'jefa-1',
        objetivo_usuario_id: 'contralor-a',
        centro_id: 'centro-b',
        ip_origen: null,
        user_agent: null,
        detalles: { centro_a: 'centro-a', centro_b: 'centro-b' },
      },
    });
    expect(prismaCreateMock).not.toHaveBeenCalled();
  });

  it('traduce detalles null a Prisma.JsonNull', async () => {
    await repository.registrarEvento({
      evento: TipoEventoSeguridad.LOGOUT,
      actorUsuarioId: 'actor-1',
      detalles: null,
    });

    expect(prismaCreateMock).toHaveBeenCalledWith({
      data: {
        evento: PrismaTipoEventoSeguridad.LOGOUT,
        actor_usuario_id: 'actor-1',
        objetivo_usuario_id: null,
        centro_id: null,
        ip_origen: null,
        user_agent: null,
        detalles: Prisma.JsonNull,
      },
    });
  });

  it('mapea exhaustivamente todos los valores de TipoEventoSeguridad a Prisma', async () => {
    const eventos = Object.values(TipoEventoSeguridad);

    for (const evento of eventos) {
      await repository.registrarEvento({ evento });
    }

    expect(prismaCreateMock).toHaveBeenCalledTimes(eventos.length);
    eventos.forEach((evento, index) => {
      const callArg = (
        prismaCreateMock.mock.calls[index] as [
          { data: { evento: PrismaTipoEventoSeguridad } },
        ]
      )[0];
      expect(callArg.data.evento).toBe(evento);
    });
  });
});
