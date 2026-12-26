export interface EstadoBloqueo {
  intentosFallidos: number;
  bloqueado: boolean;
  bloqueadoHasta: Date | null;
  minutosRestantes: number;
}
