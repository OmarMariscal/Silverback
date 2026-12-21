export interface GenerarPreFirmaDescargaParams {
  objectKey: string;
  nombreDescarga?: string;
  expiraEnSegundos?: number;
  forzarDescarga?: boolean;
  tipoMime?: string;
}
