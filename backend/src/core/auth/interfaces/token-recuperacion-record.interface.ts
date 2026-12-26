import { UsuarioAuthRecord } from './usuario-auth-record.interface';

export interface TokenRecuperacionRecord {
  id: string;
  usuarioId: string;
  tokenHash: string;
  expiraEn: Date;
  usadoEn: Date | null;
  usuario: UsuarioAuthRecord;
}
