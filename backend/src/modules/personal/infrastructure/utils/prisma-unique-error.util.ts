import { Prisma } from '@prisma/client';

export function extraerPistasUniquePrisma(
  error: Prisma.PrismaClientKnownRequestError,
): string {
  const fragmentos: string[] = [error.message];
  const meta = error.meta;

  if (meta && typeof meta === 'object') {
    const record: Record<string, unknown> = meta;
    const target = record.target;
    if (Array.isArray(target)) {
      fragmentos.push(target.map((item) => String(item)).join(','));
    } else if (typeof target === 'string') {
      fragmentos.push(target);
    }

    const driverError = record.driverAdapterError;
    if (driverError && typeof driverError === 'object') {
      const causa = (driverError as Record<string, unknown>).cause;
      if (causa && typeof causa === 'object') {
        const constraint = (causa as Record<string, unknown>).constraint;
        if (constraint && typeof constraint === 'object') {
          const constraintRecord = constraint as Record<string, unknown>;
          if (typeof constraintRecord.name === 'string') {
            fragmentos.push(constraintRecord.name);
          }
          const fields = constraintRecord.fields;
          if (Array.isArray(fields)) {
            fragmentos.push(fields.map((item) => String(item)).join(','));
          }
        }
      }
    }
  }

  return fragmentos.join(' ').toLowerCase();
}
