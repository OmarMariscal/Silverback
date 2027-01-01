import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../prisma/prisma.service'; 
import type { 
  IAuditoresQueryRepository, 
  GetAuditoresQuery 
} from '../../application/ports/auditores-query.repository.interface';
import { AuditoresDataResult } from '../../application/ports/results/auditores.result';

@Injectable()
export class PrismaAuditoresQueryRepository implements IAuditoresQueryRepository {
  constructor(private readonly prisma: PrismaService) {}

  public async obtenerAuditores(query: GetAuditoresQuery): Promise<AuditoresDataResult> {
    const { centroId } = query;

    if (!centroId) {
      return { data: [] };
    }

    const auditores = await this.prisma.auditor.findMany({
      where: {
        centro_id: centroId,
        usuario: { estado: 'ACTIVO' },
      },
      include: {
        usuario: true,
      },
    });

    // 3. Mapeo de la respuesta
    return {
      data: auditores.map((auditor) => ({
        id: auditor.id, 
        nombre_completo: auditor.usuario.nombre_completo,
        cargo_etiqueta: 'Auditor'
      }))
    };
  }
}