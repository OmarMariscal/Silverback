// frontend/src/store/layout.store.ts
// Store global de presentación del layout (título de pantalla y metadatos visuales del usuario).
// Se sincroniza automáticamente desde `auth.store.ts` tras hidratar la sesión real vía GET /auth/me.

import { create } from 'zustand';
import type { UsuarioSesionUI } from '@/types/auth-contratos';
import { normalizarRolUsuario, type RolUsuario } from '@/types/roles';

export const MAPA_ROLES: Record<RolUsuario, string> = {
  JEFA: 'Jefa de Auditoría',
  CONTRALOR_GENERAL: 'Contraloría General',
  CONTRALOR: 'Contralor de Centro',
  AUDITOR: 'Auditor',
};

/**
 * Genera el texto del cargo del usuario.
 * Centros como CUCEI o CUVALLES aplican exclusivamente a Contralores y Auditores de Centro.
 * La Jefa y Contraloría General no llevan sufijo de centro particular.
 */
export const formatearCargoUsuario = (
  rol: RolUsuario,
  centroClave?: string | null,
): string => {
  const rolLegible = MAPA_ROLES[rol] || rol;
  if (centroClave && rol !== 'JEFA' && rol !== 'CONTRALOR_GENERAL') {
    return `${rolLegible} - ${centroClave}`;
  }
  return rolLegible;
};

interface SincronizarUsuarioParams {
  nombre?: string;
  rol?: RolUsuario | string;
  centroClave?: string | null;
  correo?: string;
  avatarUrl?: string;
}

interface LayoutState {
  tituloPantallaActual: string;
  nombreUsuario: string;
  cargoUsuario: string;
  correoUsuario: string;
  rolEtiqueta: string;
  rolUsuario: RolUsuario;
  centroClave: string | null;
  urlImagenPerfil?: string;

  setTituloPantalla: (titulo: string) => void;
  setUsuarioSesion: (
    nombre: string,
    rol: string,
    centroClave?: string | null,
    avatarUrl?: string,
  ) => void;
  actualizarCentroUsuario: (centroClave: string | null) => void;
  sincronizarUsuarioSesion: (params?: SincronizarUsuarioParams) => void;
  sincronizarDesdeAuth: (usuario: UsuarioSesionUI | null) => void;
  resetearLayout: () => void;
}

const ESTADO_INICIAL_LAYOUT = {
  tituloPantallaActual: 'Plan Operativo Anual 2026',
  nombreUsuario: '',
  cargoUsuario: '',
  correoUsuario: '',
  rolEtiqueta: '',
  rolUsuario: 'CONTRALOR' as RolUsuario,
  centroClave: null as string | null,
  urlImagenPerfil: undefined as string | undefined,
};

export const useLayoutStore = create<LayoutState>((set, get) => ({
  ...ESTADO_INICIAL_LAYOUT,

  setTituloPantalla: (titulo: string) => set({ tituloPantallaActual: titulo }),

  setUsuarioSesion: (nombre, rol, centroClave, avatarUrl) => {
    const rolNormalizado = normalizarRolUsuario(rol);
    if (!rolNormalizado) {
      throw new Error(`Rol de usuario no reconocido: ${rol}`);
    }

    set({
      nombreUsuario: nombre,
      cargoUsuario: formatearCargoUsuario(rolNormalizado, centroClave),
      rolUsuario: rolNormalizado,
      rolEtiqueta: MAPA_ROLES[rolNormalizado],
      centroClave: centroClave ?? null,
      urlImagenPerfil: avatarUrl,
    });
  },

  actualizarCentroUsuario: (nuevoCentroClave: string | null) => {
    const { rolUsuario } = get();
    set({
      centroClave: nuevoCentroClave,
      cargoUsuario: formatearCargoUsuario(rolUsuario, nuevoCentroClave),
    });
  },

  sincronizarUsuarioSesion: (params) => {
    const estadoActual = get();
    const rolDeterminado = params?.rol
      ? normalizarRolUsuario(params.rol) || estadoActual.rolUsuario
      : estadoActual.rolUsuario;

    const nombreFinal = params?.nombre ?? estadoActual.nombreUsuario;
    const centroFinal =
      params?.centroClave !== undefined
        ? params.centroClave
        : estadoActual.centroClave;
    const correoFinal = params?.correo ?? estadoActual.correoUsuario;
    const avatarFinal = params?.avatarUrl ?? estadoActual.urlImagenPerfil;

    set({
      nombreUsuario: nombreFinal,
      cargoUsuario: formatearCargoUsuario(rolDeterminado, centroFinal),
      correoUsuario: correoFinal,
      rolEtiqueta: MAPA_ROLES[rolDeterminado],
      rolUsuario: rolDeterminado,
      centroClave: centroFinal,
      urlImagenPerfil: avatarFinal,
    });
  },

  sincronizarDesdeAuth: (usuario) => {
    if (!usuario) {
      set({ ...ESTADO_INICIAL_LAYOUT, tituloPantallaActual: get().tituloPantallaActual });
      return;
    }

    const centroClave = usuario.centro?.clave ?? null;
    set({
      nombreUsuario: usuario.nombreCompleto,
      cargoUsuario: formatearCargoUsuario(usuario.rol, centroClave),
      correoUsuario: usuario.correo,
      rolEtiqueta: usuario.rolEtiqueta,
      rolUsuario: usuario.rol,
      centroClave,
      urlImagenPerfil: undefined,
    });
  },

  resetearLayout: () => set({ ...ESTADO_INICIAL_LAYOUT }),
}));
