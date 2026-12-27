export interface CentroDestinoGestion {
  centroId: string;
  clave: string;
  activo: boolean;
  enJurisdiccionActor: boolean;
  contralorActivoUsuarioId: string | null;
  contralorActivoNombre: string | null;
}
