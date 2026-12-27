import type { ReactNode } from 'react';
import { requierePantallaSinCentro } from '@/services/auth.service';
import type { UsuarioSesionUI } from '@/types/auth-contratos';
import type { RolUsuario } from '@/types/roles';

export type ModuloUsuario = 'dashboard' | 'actividades' | 'poa' | 'usuarios';

export type MenuItem = {
  key: ModuloUsuario;
  label: string;
  href: string;
  icon: ReactNode;
};

const dashboardIcon = (
  <path
    strokeLinecap="round"
    strokeLinejoin="round"
    strokeWidth="2"
    d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z"
  />
);

const actividadesIcon = (
  <path
    strokeLinecap="round"
    strokeLinejoin="round"
    strokeWidth="2"
    d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
  />
);

const poaIcon = (
  <path
    strokeLinecap="round"
    strokeLinejoin="round"
    strokeWidth="2"
    d="M8 7v8a2 2 0 002 2h6M8 7V5a2 2 0 012-2h4.586a1 1 0 01.707.293l4.414 4.414a1 1 0 01.293.707V15a2 2 0 01-2 2h-2M8 7H6a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2v-2"
  />
);

const usuariosIcon = (
  <path
    strokeLinecap="round"
    strokeLinejoin="round"
    strokeWidth="2"
    d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"
  />
);

export const MENU_CONFIG: Array<Omit<MenuItem, 'href'>> = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    icon: dashboardIcon,
  },
  {
    key: 'actividades',
    label: 'Actividades',
    icon: actividadesIcon,
  },
  {
    key: 'poa',
    label: 'POA',
    icon: poaIcon,
  },
  {
    key: 'usuarios',
    label: 'Usuarios',
    icon: usuariosIcon,
  },
];

export const roleModuleMap: Record<RolUsuario, Record<ModuloUsuario, string>> = {
  JEFA: {
    dashboard: '/jefa/dashboard',
    actividades: '/jefa/actividades',
    poa: '/jefa/poa',
    usuarios: '/jefa/usuarios',
  },
  CONTRALOR_GENERAL: {
    dashboard: '/contralor-general/dashboard',
    actividades: '/contralor-general/actividades',
    poa: '/contralor-general/poa',
    usuarios: '/contralor-general/dashboard',
  },
  CONTRALOR: {
    dashboard: '/contralor/dashboard',
    actividades: '/contralor/actividades',
    poa: '/contralor/poa',
    usuarios: '/contralor/dashboard',
  },
  AUDITOR: {
    dashboard: '/auditor/dashboard',
    actividades: '/auditor/actividades',
    poa: '/auditor/poa',
    usuarios: '/auditor/dashboard',
  },
};

export const moduleApiSupport: Record<RolUsuario, Record<ModuloUsuario, boolean>> = {
  JEFA: { dashboard: true, actividades: true, poa: true, usuarios: true },
  CONTRALOR_GENERAL: {
    dashboard: false,
    actividades: false,
    poa: false,
    usuarios: false,
  },
  CONTRALOR: { dashboard: true, actividades: true, poa: true, usuarios: false },
  AUDITOR: { dashboard: false, actividades: false, poa: false, usuarios: false },
};

export const getModulePath = (rol: RolUsuario, modulo: ModuloUsuario): string =>
  roleModuleMap[rol][modulo];

/**
 * Devuelve los ítems del sidebar para el rol activo.
 * El módulo `Usuarios` (`/jefa/usuarios`) es visible únicamente para `JEFA`.
 */
export const getMenuItemsByRol = (rol: RolUsuario): MenuItem[] =>
  MENU_CONFIG.filter((item) => item.key !== 'usuarios' || rol === 'JEFA').map(
    (item) => ({
      ...item,
      href: getModulePath(rol, item.key),
    }),
  );

export const resolveDefaultModulePath = (rol: RolUsuario): string =>
  getModulePath(rol, 'dashboard');

/**
 * Resuelve la ruta destino tras autenticación o hidratación de sesión:
 * - `CONTRALOR` / `AUDITOR` sin centro asignado -> `/sin-centro`
 * - Resto de roles/casos -> dashboard de su rol.
 */
export const resolverRutaInicioUsuario = (usuario: UsuarioSesionUI): string => {
  if (requierePantallaSinCentro(usuario)) {
    return '/sin-centro';
  }
  return resolveDefaultModulePath(usuario.rol);
};

export const getModuleTitle = (modulo: ModuloUsuario): string => {
  switch (modulo) {
    case 'dashboard':
      return 'Dashboard';
    case 'actividades':
      return 'Actividades';
    case 'poa':
      return 'POA';
    case 'usuarios':
      return 'Usuarios';
  }
};
