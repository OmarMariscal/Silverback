import { SetMetadata } from '@nestjs/common';

export const ALLOW_WITHOUT_CENTER_KEY = 'allowWithoutCenter';

/**
 * Permite ejecutar un endpoint autenticado cuando el usuario activo
 * (CONTRALOR o AUDITOR) tiene centro_id === null.
 */
export const AllowWithoutCenter = () =>
  SetMetadata(ALLOW_WITHOUT_CENTER_KEY, true);
