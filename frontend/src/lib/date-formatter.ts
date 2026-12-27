// frontend/src/lib/date-formatter.ts
// Utilidad única y oficial de formateo de fechas para Silverback.
// Estándar regional obligatorio (AGENTS.md / 05-arquitectura-frontend.md):
//   - Backend serializa en ISO 8601 UTC.
//   - Frontend formatea estrictamente en DD/MM/AAAA y zona horaria America/Mexico_City (GMT-6).

const ZONA_HORARIA_INSTITUCIONAL = 'America/Mexico_City';

const formateadorFecha = new Intl.DateTimeFormat('es-MX', {
  timeZone: ZONA_HORARIA_INSTITUCIONAL,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

const formateadorFechaHora = new Intl.DateTimeFormat('es-MX', {
  timeZone: ZONA_HORARIA_INSTITUCIONAL,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function extraerPartes(
  formatter: Intl.DateTimeFormat,
  fecha: Date,
): Record<string, string> {
  const partes: Record<string, string> = {};
  for (const part of formatter.formatToParts(fecha)) {
    if (part.type !== 'literal') {
      partes[part.type] = part.value;
    }
  }
  return partes;
}

// Detecta fechas puras de calendario sin hora significativa ("YYYY-MM-DD" o "YYYY-MM-DDT00:00:00(.000)Z")
// para evitar que el desplazamiento GMT-6 retroceda un día (ej. "2026-01-15T00:00:00.000Z" -> "15/01/2026").
const REGEX_FECHA_CALENDARIO_UTC =
  /^(\d{4})-(\d{2})-(\d{2})(?:T00:00:00(?:\.0+)?Z)?$/;

/**
 * Convierte una fecha ISO 8601 UTC al formato institucional DD/MM/AAAA en GMT-6.
 * Preserva fechas de calendario puras a medianoche UTC (ej. periodo_ejecucion) sin restar un día.
 * Ejemplo: "2026-01-15T00:00:00.000Z" -> "15/01/2026"
 * Ejemplo: "2026-10-14T16:15:00.000Z" -> "14/10/2026"
 */
export function formatearFechaLatam(fechaIso?: string | null): string {
  if (!fechaIso) return 'N/A';

  const matchCalendario = REGEX_FECHA_CALENDARIO_UTC.exec(fechaIso.trim());
  if (matchCalendario) {
    const [, year, month, day] = matchCalendario;
    return `${day}/${month}/${year}`;
  }

  const fecha = new Date(fechaIso);
  if (Number.isNaN(fecha.getTime())) return fechaIso;

  const p = extraerPartes(formateadorFecha, fecha);
  return `${p.day}/${p.month}/${p.year}`;
}

/**
 * Convierte una fecha ISO 8601 UTC al formato institucional DD/MM/AAAA, HH:mm hrs en GMT-6.
 * Ejemplo: "2026-10-14T16:15:00.000Z" -> "14/10/2026, 10:15 hrs"
 */
export function formatearFechaHoraLatam(fechaIso?: string | null): string {
  if (!fechaIso) return 'N/A';
  const fecha = new Date(fechaIso);
  if (Number.isNaN(fecha.getTime())) return fechaIso;

  const p = extraerPartes(formateadorFechaHora, fecha);
  return `${p.day}/${p.month}/${p.year}, ${p.hour}:${p.minute} hrs`;
}

/**
 * Convierte una fecha ISO 8601 UTC a prosa con hora en GMT-6.
 * Ejemplo: "2026-10-14T16:15:00.000Z" -> "14/10/2026 a las 10:15 hrs"
 */
export function formatearFechaConHoraEnProsa(fechaIso?: string | null): string {
  if (!fechaIso) return 'N/A';
  const fecha = new Date(fechaIso);
  if (Number.isNaN(fecha.getTime())) return fechaIso;

  const p = extraerPartes(formateadorFechaHora, fecha);
  return `${p.day}/${p.month}/${p.year} a las ${p.hour}:${p.minute} hrs`;
}

/**
 * Formatea un periodo de ejecución inicio — fin en DD/MM/AAAA (GMT-6).
 * Ejemplo: "15/01/2026 — 15/02/2026"
 */
export function formatearRangoFechasLatam(
  inicioIso?: string | null,
  finIso?: string | null,
): string {
  if (!inicioIso && !finIso) return 'Sin periodo definido';
  return `${formatearFechaLatam(inicioIso)} — ${formatearFechaLatam(finIso)}`;
}

/**
 * Calcula los días naturales restantes entre hoy (GMT-6) y una fecha límite ISO.
 * Retorna valores negativos si la fecha ya venció.
 */
export function calcularDiasParaCierre(fechaIso?: string | null): number {
  if (!fechaIso) return 999;

  const pHoy = extraerPartes(formateadorFecha, new Date());
  const utcHoy = Date.UTC(
    Number(pHoy.year),
    Number(pHoy.month) - 1,
    Number(pHoy.day),
  );

  const matchCalendario = REGEX_FECHA_CALENDARIO_UTC.exec(fechaIso.trim());
  if (matchCalendario) {
    const [, year, month, day] = matchCalendario;
    const utcObj = Date.UTC(Number(year), Number(month) - 1, Number(day));
    return Math.round((utcObj - utcHoy) / (1000 * 60 * 60 * 24));
  }

  const objetivo = new Date(fechaIso);
  if (Number.isNaN(objetivo.getTime())) return 999;

  const pObj = extraerPartes(formateadorFecha, objetivo);
  const utcObj = Date.UTC(
    Number(pObj.year),
    Number(pObj.month) - 1,
    Number(pObj.day),
  );

  return Math.round((utcObj - utcHoy) / (1000 * 60 * 60 * 24));
}
