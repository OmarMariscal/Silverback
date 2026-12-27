export interface EnviarRecuperacionPasswordParams {
  destinatario: string;
  nombreCompleto: string;
  enlaceRestablecimiento: string;
  expiraEnMinutos: number;
  asistidoPorJefatura: boolean;
}
