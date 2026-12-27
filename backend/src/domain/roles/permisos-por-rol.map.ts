import { Roles } from './roles.enum';
import { Permisos } from './permisos.enum';

export const PERMISOS_POR_DEFECTO: Record<Roles, Permisos[]> = {
  [Roles.CONTRALOR_GENERAL]: [
    Permisos.LEER_POA,
    Permisos.GESTIONAR_PERSONAL_JURISDICCION,
    Permisos.GESTIONAR_CENTROS_UNIVERSITARIOS,
    Permisos.GESTIONAR_JEFATURAS,
  ],
  [Roles.JEFA]: [
    // POA
    Permisos.LEER_POA,
    Permisos.GESTIONAR_SUPERVISION_POA,

    Permisos.VER_DASHBOARD_JEFATURA,

    // SubActividades
    Permisos.GESTIONAR_SUPERVISION_SUBACTIVIDADES,

    // Gobernanza y Gestión de Personal
    Permisos.GESTIONAR_PERSONAL_JURISDICCION,
  ],
  [Roles.CONTRALOR]: [
    // POA
    Permisos.LEER_POA,
    Permisos.GESTIONAR_CONTENIDO_POA,
    Permisos.GESTIONAR_TRABAJO_POA,

    //SubActividades
    Permisos.VER_DASHBOARD_CONTRALOR,
    Permisos.GESTIONAR_TRABAJO_SUBACTIVIDADES,
  ],
  [Roles.AUDITOR]: [Permisos.LEER_POA, Permisos.VER_DASHBOARD_AUDITOR],
};
