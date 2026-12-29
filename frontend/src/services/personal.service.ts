// frontend/src/services/personal.service.ts
// Capa de servicios HTTP para todos los endpoints de /api/v1/personal/* (Sprint 04).
// Todas las mutaciones envían automáticamente cookies HttpOnly y `X-Requested-With: Silverback` vía `api.ts`.

import { api } from './api';
import type { MensajeOperacionResponseDto } from '@/types/auth-api';
import type {
  CambiarCentroUsuarioRequestDto,
  CambioCentroResponseDto,
  CrearInvitacionRequestDto,
  EstadoInvitacionApi,
  EstadoUsuarioResponseDto,
  HistorialCentrosResponseDto,
  InhabilitarUsuarioRequestDto,
  IntercambiarContraloresRequestDto,
  IntercambiarContraloresResponseDto,
  InvitacionItemDto,
  InvitacionesListResponseDto,
  PersonalResumenResponseDto,
  ReactivarUsuarioRequestDto,
} from '@/types/personal-api';

export const personalService = {
  /** 1. GET /api/v1/personal/resumen */
  obtenerResumen: async (): Promise<PersonalResumenResponseDto> => {
    const res = await api.get<PersonalResumenResponseDto>('/personal/resumen');
    return res.data;
  },

  /** 2. GET /api/v1/personal/invitaciones?estado=PENDIENTE */
  listarInvitaciones: async (
    estado: EstadoInvitacionApi = 'PENDIENTE',
  ): Promise<InvitacionesListResponseDto> => {
    const res = await api.get<InvitacionesListResponseDto>(
      '/personal/invitaciones',
      { params: { estado } },
    );
    return res.data;
  },

  /** 3. POST /api/v1/personal/invitaciones */
  crearInvitacion: async (
    payload: CrearInvitacionRequestDto,
  ): Promise<InvitacionItemDto> => {
    const res = await api.post<InvitacionItemDto>(
      '/personal/invitaciones',
      payload,
    );
    return res.data;
  },

  /** 4. POST /api/v1/personal/invitaciones/:invitacionId/reenviar */
  reenviarInvitacion: async (
    invitacionId: string,
  ): Promise<InvitacionItemDto> => {
    const res = await api.post<InvitacionItemDto>(
      `/personal/invitaciones/${invitacionId}/reenviar`,
    );
    return res.data;
  },

  /** 5. POST /api/v1/personal/invitaciones/:invitacionId/revocar */
  revocarInvitacion: async (
    invitacionId: string,
  ): Promise<MensajeOperacionResponseDto> => {
    const res = await api.post<MensajeOperacionResponseDto>(
      `/personal/invitaciones/${invitacionId}/revocar`,
    );
    return res.data;
  },

  /** 6. PATCH /api/v1/personal/usuarios/:usuarioId/centro */
  cambiarCentroUsuario: async (
    usuarioId: string,
    payload: CambiarCentroUsuarioRequestDto,
  ): Promise<CambioCentroResponseDto> => {
    const res = await api.patch<CambioCentroResponseDto>(
      `/personal/usuarios/${usuarioId}/centro`,
      payload,
    );
    return res.data;
  },

  /** 7. POST /api/v1/personal/contralores/intercambiar */
  intercambiarContralores: async (
    payload: IntercambiarContraloresRequestDto,
  ): Promise<IntercambiarContraloresResponseDto> => {
    const res = await api.post<IntercambiarContraloresResponseDto>(
      '/personal/contralores/intercambiar',
      payload,
    );
    return res.data;
  },

  /** 8. POST /api/v1/personal/usuarios/:usuarioId/inhabilitar */
  inhabilitarUsuario: async (
    usuarioId: string,
    payload: InhabilitarUsuarioRequestDto,
  ): Promise<EstadoUsuarioResponseDto> => {
    const res = await api.post<EstadoUsuarioResponseDto>(
      `/personal/usuarios/${usuarioId}/inhabilitar`,
      payload,
    );
    return res.data;
  },

  /** 9. POST /api/v1/personal/usuarios/:usuarioId/reactivar */
  reactivarUsuario: async (
    usuarioId: string,
    payload: ReactivarUsuarioRequestDto,
  ): Promise<EstadoUsuarioResponseDto> => {
    const res = await api.post<EstadoUsuarioResponseDto>(
      `/personal/usuarios/${usuarioId}/reactivar`,
      payload,
    );
    return res.data;
  },

  /** 10. POST /api/v1/personal/usuarios/:usuarioId/enviar-recuperacion */
  enviarRecuperacion: async (
    usuarioId: string,
  ): Promise<MensajeOperacionResponseDto> => {
    const res = await api.post<MensajeOperacionResponseDto>(
      `/personal/usuarios/${usuarioId}/enviar-recuperacion`,
    );
    return res.data;
  },

  /** 11. GET /api/v1/personal/usuarios/:usuarioId/historial-centros */
  obtenerHistorialCentros: async (
    usuarioId: string,
  ): Promise<HistorialCentrosResponseDto> => {
    const res = await api.get<HistorialCentrosResponseDto>(
      `/personal/usuarios/${usuarioId}/historial-centros`,
    );
    return res.data;
  },
};
