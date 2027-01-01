// frontend/src/services/personal.adapter.ts
// Funciones puras de transformación DTO (snake_case) -> Contratos UI (camelCase) para /jefa/usuarios.
// Todas las fechas se formatean exclusivamente con `src/lib/date-formatter.ts` (DD/MM/AAAA, America/Mexico_City).

import { formatearFechaLatam } from '@/lib/date-formatter';
import { obtenerInicialesNombre } from '@/services/auth.service';
import type {
  CentroPersonalDto,
  DetallesUsuarioExistenteInactivoDto,
  HistorialAdscripcionItemDto,
  IntegrantePlantelDto,
  InvitacionItemDto,
  PersonalKpisDto,
  RolInvitablePersonalApi,
  UsuarioInhabilitadoDto,
  UsuarioSinCentroDto,
} from '@/types/personal-api';
import type {
  CentroPersonalUI,
  HistorialAdscripcionUI,
  IntegrantePlantelUI,
  InvitacionPendienteUI,
  OpcionCentroSelectorUI,
  OpcionContralorIntercambioUI,
  OpcionUsuarioAsignableUI,
  PersonalKpisUI,
  RolPersonalOperativoUI,
  UsuarioInhabilitadoUI,
  UsuarioSinCentroUI,
} from '@/types/personal-contratos';

const ETIQUETA_ROL_PERSONAL: Record<RolInvitablePersonalApi, string> = {
  JEFA: 'Jefa de Auditoría',
  CONTRALOR: 'Contralor Titular',
  AUDITOR: 'Auditor Auxiliar',
};

const KPIS_VACIOS: PersonalKpisUI = {
  totalCentros: 0,
  centrosConTitular: 0,
  centrosVacantes: 0,
  invitacionesPendientes: 0,
  usuariosSinCentro: 0,
  usuariosInhabilitados: 0,
  totalOtrosUsuarios: 0,
  permiteIntercambio: false,
};

export function adaptarKpisPersonalUI(
  dto: PersonalKpisDto | null | undefined,
): PersonalKpisUI {
  if (!dto) return KPIS_VACIOS;

  return {
    totalCentros: dto.total_centros,
    centrosConTitular: dto.centros_con_titular,
    centrosVacantes: dto.centros_vacantes,
    invitacionesPendientes: dto.invitaciones_pendientes,
    usuariosSinCentro: dto.usuarios_sin_centro,
    usuariosInhabilitados: dto.usuarios_inhabilitados,
    totalOtrosUsuarios: dto.usuarios_sin_centro + dto.usuarios_inhabilitados,
    permiteIntercambio: dto.permite_intercambio,
  };
}

export function adaptarIntegrantePlantelUI(
  dto: IntegrantePlantelDto,
): IntegrantePlantelUI {
  return {
    usuarioId: dto.usuario_id,
    nombreCompleto: dto.nombre_completo,
    iniciales: obtenerInicialesNombre(dto.nombre_completo),
    correo: dto.correo,
    fechaAsignacionTexto: dto.fecha_asignacion
      ? formatearFechaLatam(dto.fecha_asignacion)
      : null,
  };
}

export function adaptarCentroPersonalUI(
  dto: CentroPersonalDto,
): CentroPersonalUI {
  const auditores = dto.auditores.map(adaptarIntegrantePlantelUI);
  const totalAuditores = auditores.length;
  const etiquetaAuditores =
    totalAuditores === 1 ? '1 Auditor' : `${totalAuditores} Auditores`;

  return {
    id: dto.id,
    clave: dto.clave,
    nombre: dto.nombre,
    contralorActual: dto.contralor_actual
      ? adaptarIntegrantePlantelUI(dto.contralor_actual)
      : null,
    auditores,
    totalAuditores,
    etiquetaAuditores,
    estaVacante: dto.contralor_actual === null,
  };
}

export function adaptarInvitacionPendienteUI(
  dto: InvitacionItemDto,
): InvitacionPendienteUI {
  return {
    id: dto.id,
    nombreCompleto: dto.nombre_completo,
    correo: dto.correo,
    rol: dto.rol,
    rolEtiqueta: ETIQUETA_ROL_PERSONAL[dto.rol],
    centro: dto.centro
      ? {
          id: dto.centro.id,
          clave: dto.centro.clave,
          nombre: dto.centro.nombre,
        }
      : null,
    centroClaveTexto: dto.centro ? dto.centro.clave : 'Sin centro asignado',
    estado: dto.estado,
    fechaCreacionTexto: formatearFechaLatam(dto.fecha_creacion),
    expiraEnTexto: formatearFechaLatam(dto.expira_en),
  };
}

export function adaptarUsuarioSinCentroUI(
  dto: UsuarioSinCentroDto,
): UsuarioSinCentroUI {
  return {
    usuarioId: dto.usuario_id,
    nombreCompleto: dto.nombre_completo,
    iniciales: obtenerInicialesNombre(dto.nombre_completo),
    correo: dto.correo,
    rol: dto.rol,
    rolEtiqueta: ETIQUETA_ROL_PERSONAL[dto.rol],
    ultimoCentroClave: dto.ultimo_centro_clave,
    fechaSalidaTexto: dto.fecha_salida
      ? formatearFechaLatam(dto.fecha_salida)
      : null,
  };
}

export function adaptarUsuarioInhabilitadoUI(
  dto: UsuarioInhabilitadoDto,
): UsuarioInhabilitadoUI {
  return {
    usuarioId: dto.usuario_id,
    nombreCompleto: dto.nombre_completo,
    iniciales: obtenerInicialesNombre(dto.nombre_completo),
    correo: dto.correo,
    rol: dto.rol,
    rolEtiqueta: ETIQUETA_ROL_PERSONAL[dto.rol],
    fechaBajaTexto: dto.fecha_baja ? formatearFechaLatam(dto.fecha_baja) : null,
    motivoBaja: dto.motivo_baja,
  };
}

/**
 * Extrae y adapta los metadatos de un conflicto `409 USUARIO_EXISTENTE_INACTIVO`
 * para precargar `ModalReactivarUsuario` desde `ModalInvitarUsuario`.
 */
export function adaptarUsuarioInhabilitadoDesdeDetalles409(
  detalles: Record<string, unknown> | undefined,
  correoFallback: string,
): UsuarioInhabilitadoUI | undefined {
  if (!detalles) return undefined;

  const d = detalles as Partial<DetallesUsuarioExistenteInactivoDto>;
  if (typeof d.usuario_id !== 'string' || typeof d.nombre_completo !== 'string') {
    return undefined;
  }

  const rol: RolPersonalOperativoUI =
    d.rol === 'AUDITOR' ? 'AUDITOR' : 'CONTRALOR';

  return {
    usuarioId: d.usuario_id,
    nombreCompleto: d.nombre_completo,
    iniciales: obtenerInicialesNombre(d.nombre_completo),
    correo: correoFallback,
    rol,
    rolEtiqueta: ETIQUETA_ROL_PERSONAL[rol],
    fechaBajaTexto:
      typeof d.fecha_baja === 'string'
        ? formatearFechaLatam(d.fecha_baja)
        : null,
    motivoBaja: typeof d.motivo_baja === 'string' ? d.motivo_baja : null,
  };
}

export function adaptarHistorialAdscripcionUI(
  dto: HistorialAdscripcionItemDto,
): HistorialAdscripcionUI {
  const fechaInicioTexto = formatearFechaLatam(dto.fecha_inicio);
  const fechaFinTexto = dto.fecha_fin
    ? formatearFechaLatam(dto.fecha_fin)
    : null;
  const esVigente = dto.fecha_fin === null;

  return {
    id: dto.id,
    centroClave: dto.centro.clave,
    centroNombre: dto.centro.nombre,
    rol: dto.rol,
    fechaInicioTexto,
    fechaFinTexto,
    esVigente,
    periodoTexto: esVigente
      ? `Vigente desde ${fechaInicioTexto}`
      : `${fechaInicioTexto} — ${fechaFinTexto}`,
    motivo: dto.motivo,
    asignadoPorNombre: dto.asignado_por?.nombre_completo ?? null,
  };
}

// ==========================================
// CONSTRUCTORES DE OPCIONES PARA MODALES
// ==========================================

export function construirOpcionesCentrosSelector(
  centros: CentroPersonalUI[],
): OpcionCentroSelectorUI[] {
  return centros.map((centro) => ({
    centroId: centro.id,
    clave: centro.clave,
    nombre: centro.nombre,
    estaOcupado: !centro.estaVacante,
    contralorActualNombre: centro.contralorActual?.nombreCompleto ?? null,
  }));
}

export function construirOpcionesUsuariosAsignables(
  centros: CentroPersonalUI[],
  usuariosSinCentro: UsuarioSinCentroUI[],
  rolObjetivo: RolPersonalOperativoUI,
  excluirCentroId: string | null = null,
): OpcionUsuarioAsignableUI[] {
  const opciones: OpcionUsuarioAsignableUI[] = [];

  // 1. Prioriza usuarios activos disponibles sin centro
  for (const u of usuariosSinCentro) {
    if (u.rol === rolObjetivo) {
      opciones.push({
        usuarioId: u.usuarioId,
        nombreCompleto: u.nombreCompleto,
        correo: u.correo,
        rol: u.rol,
        centroOrigenId: null,
        centroOrigenClave: null,
      });
    }
  }

  // 2. Añade usuarios activos adscritos a otros centros (traslado directo)
  for (const centro of centros) {
    if (excluirCentroId && centro.id === excluirCentroId) continue;

    if (rolObjetivo === 'CONTRALOR' && centro.contralorActual) {
      opciones.push({
        usuarioId: centro.contralorActual.usuarioId,
        nombreCompleto: centro.contralorActual.nombreCompleto,
        correo: centro.contralorActual.correo,
        rol: 'CONTRALOR',
        centroOrigenId: centro.id,
        centroOrigenClave: centro.clave,
      });
    }

    if (rolObjetivo === 'AUDITOR') {
      for (const auditor of centro.auditores) {
        opciones.push({
          usuarioId: auditor.usuarioId,
          nombreCompleto: auditor.nombreCompleto,
          correo: auditor.correo,
          rol: 'AUDITOR',
          centroOrigenId: centro.id,
          centroOrigenClave: centro.clave,
        });
      }
    }
  }

  return opciones;
}

export function construirOpcionesContraloresIntercambio(
  centros: CentroPersonalUI[],
): OpcionContralorIntercambioUI[] {
  const opciones: OpcionContralorIntercambioUI[] = [];

  for (const centro of centros) {
    if (centro.contralorActual) {
      opciones.push({
        usuarioId: centro.contralorActual.usuarioId,
        nombreCompleto: centro.contralorActual.nombreCompleto,
        centroId: centro.id,
        centroClave: centro.clave,
      });
    }
  }

  return opciones;
}

// ==========================================
// FILTROS PUROS DE BÚSQUEDA EN VIVO
// ==========================================

function normalizarTermino(texto: string): string {
  return texto
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function coincideTexto(campos: Array<string | null | undefined>, query: string): boolean {
  if (!query) return true;
  return campos.some((campo) =>
    campo ? normalizarTermino(campo).includes(query) : false,
  );
}

export function filtrarCentrosPorBusqueda(
  centros: CentroPersonalUI[],
  busqueda: string,
): CentroPersonalUI[] {
  const q = normalizarTermino(busqueda);
  if (!q) return centros;

  return centros.filter((c) =>
    coincideTexto(
      [
        c.clave,
        c.nombre,
        c.estaVacante ? 'vacante' : 'titular',
        c.contralorActual?.nombreCompleto,
        c.contralorActual?.correo,
        ...c.auditores.flatMap((a) => [a.nombreCompleto, a.correo]),
      ],
      q,
    ),
  );
}

export function filtrarInvitacionesPorBusqueda(
  invitaciones: InvitacionPendienteUI[],
  busqueda: string,
): InvitacionPendienteUI[] {
  const q = normalizarTermino(busqueda);
  if (!q) return invitaciones;

  return invitaciones.filter((inv) =>
    coincideTexto(
      [
        inv.nombreCompleto,
        inv.correo,
        inv.rol,
        inv.rolEtiqueta,
        inv.centro?.clave,
        inv.centro?.nombre,
        inv.centroClaveTexto,
      ],
      q,
    ),
  );
}

export function filtrarUsuariosSinCentroPorBusqueda(
  usuarios: UsuarioSinCentroUI[],
  busqueda: string,
): UsuarioSinCentroUI[] {
  const q = normalizarTermino(busqueda);
  if (!q) return usuarios;

  return usuarios.filter((u) =>
    coincideTexto(
      [
        u.nombreCompleto,
        u.correo,
        u.rol,
        u.rolEtiqueta,
        u.ultimoCentroClave,
        'sin centro',
      ],
      q,
    ),
  );
}

export function filtrarUsuariosInhabilitadosPorBusqueda(
  usuarios: UsuarioInhabilitadoUI[],
  busqueda: string,
): UsuarioInhabilitadoUI[] {
  const q = normalizarTermino(busqueda);
  if (!q) return usuarios;

  return usuarios.filter((u) =>
    coincideTexto(
      [
        u.nombreCompleto,
        u.correo,
        u.rol,
        u.rolEtiqueta,
        u.motivoBaja,
        'inhabilitado',
        'baja',
      ],
      q,
    ),
  );
}
