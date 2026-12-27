import { UsuarioAuthRecord } from './usuario-auth-record.interface';

export interface SesionAuthRecord {
  id: string;
  usuarioId: string;
  familiaId: string;
  tokenHash: string;
  recordarDispositivo: boolean;
  expiraEn: Date;
  revocadoEn: Date | null;
  reemplazadoPorId: string | null;
  usuario: UsuarioAuthRecord;
}
