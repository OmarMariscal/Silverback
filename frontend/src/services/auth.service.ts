// frontend/src/services/auth.service.ts
// Compatibilidad transitoria mientras FE-BFF-02 reescribe la capa completa de auth.service.ts
// contra los 11 endpoints reales de /api/v1/auth/* (cookies HttpOnly, sin localStorage ni MOCK_SESSION).

import { api } from './api';
import type { AuthLoginRequestDto, AuthSessionResponseDto } from '@/types/auth-api';
import { normalizarRolUsuario, type RolUsuario } from '@/types/roles';

export interface UsuarioSesion {
  id: string;
  nombre_completo: string;
  rol: RolUsuario;
  centro_id?: string | null;
  centro_clave?: string | null;
  perfil_id?: string | null;
  avatar_url?: string;
}

const SESION_BASE_POR_ROL: Record<RolUsuario, UsuarioSesion> = {
  JEFA: {
    id: '',
    nombre_completo: 'Jefatura de Auditoría',
    rol: 'JEFA',
    centro_id: null,
    centro_clave: null,
  },
  CONTRALOR: {
    id: '',
    nombre_completo: 'Contralor de Centro',
    rol: 'CONTRALOR',
    centro_id: null,
    centro_clave: null,
  },
  AUDITOR: {
    id: '',
    nombre_completo: 'Auditor Auxiliar',
    rol: 'AUDITOR',
    centro_id: null,
    centro_clave: null,
  },
  CONTRALOR_GENERAL: {
    id: '',
    nombre_completo: 'Titular de la Contraloría General',
    rol: 'CONTRALOR_GENERAL',
    centro_id: null,
    centro_clave: null,
  },
};

export const authService = {
  obtenerUsuarioSesion: (rolSugerido?: RolUsuario): UsuarioSesion => {
    const rolDeterminado = rolSugerido ?? 'CONTRALOR';
    return { ...SESION_BASE_POR_ROL[rolDeterminado] };
  },

  iniciarSesion: async (
    credenciales: AuthLoginRequestDto,
  ): Promise<UsuarioSesion> => {
    const respuesta = await api.post<AuthSessionResponseDto>(
      '/auth/login',
      credenciales,
    );
    const { usuario } = respuesta.data;
    const rolNormalizado = normalizarRolUsuario(usuario.rol) ?? 'CONTRALOR';

    return {
      id: usuario.id,
      nombre_completo: usuario.nombre_completo,
      rol: rolNormalizado,
      centro_id: usuario.centro?.id ?? null,
      centro_clave: usuario.centro?.clave ?? null,
      perfil_id: usuario.perfil_id,
    };
  },

  cerrarSesion: async (): Promise<void> => {
    await api.post('/auth/logout');
  },
};
