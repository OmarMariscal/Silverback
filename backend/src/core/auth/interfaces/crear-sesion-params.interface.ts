export interface CrearSesionParams {
  id?: string;
  usuarioId: string;
  familiaId: string;
  tokenHash: string;
  recordarDispositivo: boolean;
  userAgent: string | null;
  ipOrigen: string | null;
  expiraEn: Date;
}
