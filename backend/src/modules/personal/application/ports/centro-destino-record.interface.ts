export interface CentroDestinoRecord {
  id: string;
  clave: string;
  nombre: string;
  activo: boolean;
  jefaUsuarioId: string | null;
  contralorActivoUsuarioId: string | null;
  contralorActivoNombre: string | null;
}
