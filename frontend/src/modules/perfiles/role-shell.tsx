'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { HeaderPOA } from '@/components/ui/HeaderPoa';
import {
  getMenuItemsByRol,
  getModuleTitle,
  moduleApiSupport,
  resolveDefaultModulePath,
  roleModuleMap,
  type ModuloUsuario,
} from '@/modules/perfiles/role-menu';
import { requierePantallaSinCentro } from '@/services/auth.service';
import { useAuthStore } from '@/store/auth.store';
import { useLayoutStore } from '@/store/layout.store';
import type { ErrorCambiarPasswordUI } from '@/types/auth-contratos';
import { ROLES_USUARIO, type RolUsuario } from '@/types/roles';

const ETIQUETAS_ROL: Record<RolUsuario, string> = {
  JEFA: 'Jefatura',
  CONTRALOR_GENERAL: 'Contraloría General',
  CONTRALOR: 'Contralor',
  AUDITOR: 'Auditor',
};

const METADATA_POR_RUTA: Record<string, { title: string; subtitle: string }> = {
  '/contralor/dashboard': {
    title: 'Panel de Gestión - Contralor',
    subtitle:
      'Mi resumen operativo del centro universitario y el seguimiento de la cartera de actividades.',
  },
  '/contralor/actividades': {
    title: 'Actividades del Contralor',
    subtitle:
      'Listado y control del centro universitario con filtros por estado, semáforo y tipo de actividad.',
  },
  '/contralor/poa': {
    title: 'Plan Operativo Anual',
    subtitle: 'Configura las actividades e indicadores para este ciclo fiscal.',
  },
  '/jefa/dashboard': {
    title: 'Panel de Supervisión Global',
    subtitle:
      'Resumen operativo de la red de centros universitarios y seguimiento de actividades.',
  },
  '/jefa/actividades': {
    title: 'Actividades de Jefatura',
    subtitle: 'Directorio de actividades del total de la red de contralores y centros.',
  },
  '/jefa/poa': {
    title: 'Supervisión de Planes Operativos Anuales',
    subtitle: 'Revisión, dictamen y autorización de los POA por centro universitario.',
  },
  '/jefa/usuarios': {
    title: 'Gestión de Usuarios y Centros',
    subtitle:
      'Administra invitaciones, asignaciones por plantel, rotaciones bienales y vigencia de cuentas.',
  },
};

function resolverModuloDesdeRuta(pathname: string): ModuloUsuario {
  if (pathname.includes('/usuarios')) return 'usuarios';
  if (pathname.includes('/actividades')) return 'actividades';
  if (pathname.includes('/poa')) return 'poa';
  return 'dashboard';
}

function resolverRolDeRuta(pathname: string): RolUsuario | undefined {
  return ROLES_USUARIO.find((rol) => {
    const prefijo = roleModuleMap[rol].dashboard.replace('/dashboard', '');
    return pathname === prefijo || pathname.startsWith(`${prefijo}/`);
  });
}

function cumplePoliticaPassword(
  actual: string,
  nueva: string,
  confirmacion: string,
): boolean {
  return (
    actual.length > 0 &&
    nueva.length >= 10 &&
    /[A-Z]/.test(nueva) &&
    /[a-z]/.test(nueva) &&
    /\d/.test(nueva) &&
    nueva !== actual &&
    nueva === confirmacion
  );
}

export default function RoleShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [logoError, setLogoError] = useState(false);

  // Selectores atómicos sobre auth.store y layout.store (React 19 + Zustand 5)
  const usuario = useAuthStore((state) => state.usuario);
  const estadoHidratacion = useAuthStore((state) => state.estadoHidratacion);
  const estaCerrandoSesion = useAuthStore((state) => state.estaCerrandoSesion);
  const estaCambiandoPassword = useAuthStore((state) => state.estaCambiandoPassword);
  const modalCambiarPasswordAbierto = useAuthStore(
    (state) => state.modalCambiarPasswordAbierto,
  );
  const modalLogoutGlobalAbierto = useAuthStore(
    (state) => state.modalLogoutGlobalAbierto,
  );
  const toastSeguridad = useAuthStore((state) => state.toastSeguridad);
  const hidratarSesion = useAuthStore((state) => state.hidratarSesion);
  const cambiarPassword = useAuthStore((state) => state.cambiarPassword);
  const cerrarSesion = useAuthStore((state) => state.cerrarSesion);
  const cerrarTodasLasSesiones = useAuthStore(
    (state) => state.cerrarTodasLasSesiones,
  );
  const abrirModalCambiarPassword = useAuthStore(
    (state) => state.abrirModalCambiarPassword,
  );
  const cerrarModalCambiarPassword = useAuthStore(
    (state) => state.cerrarModalCambiarPassword,
  );
  const abrirModalLogoutGlobal = useAuthStore(
    (state) => state.abrirModalLogoutGlobal,
  );
  const cerrarModalLogoutGlobal = useAuthStore(
    (state) => state.cerrarModalLogoutGlobal,
  );
  const limpiarToastSeguridad = useAuthStore(
    (state) => state.limpiarToastSeguridad,
  );

  const setTituloPantalla = useLayoutStore((state) => state.setTituloPantalla);

  // Estado local del formulario transitorio de cambio de contraseña (se sustituirá por FE-UI-03)
  const [passActual, setPassActual] = useState('');
  const [passNueva, setPassNueva] = useState('');
  const [passConfirm, setPassConfirm] = useState('');
  const [errorPassword, setErrorPassword] = useState<ErrorCambiarPasswordUI | null>(
    null,
  );

  // 1. Hidratación de sesión real contra GET /api/v1/auth/me
  useEffect(() => {
    if (estadoHidratacion === 'idle') {
      void hidratarSesion();
    }
  }, [estadoHidratacion, hidratarSesion]);

  const rolUsuario: RolUsuario = usuario?.rol ?? 'CONTRALOR';
  const moduloActual = resolverModuloDesdeRuta(pathname);
  const soportaApi = moduleApiSupport[rolUsuario][moduloActual];

  const metaActual = useMemo(() => {
    if (METADATA_POR_RUTA[pathname]) {
      return METADATA_POR_RUTA[pathname];
    }
    if (pathname.includes('/subactividades/')) {
      return {
        title: 'Entrega de subactividad',
        subtitle:
          'Consulta el estado, atiende las observaciones y presenta las evidencias correspondientes.',
      };
    }
    if (/\/actividades\/[^/]+$/.test(pathname)) {
      return {
        title: 'Detalle de actividad',
        subtitle: `Consulta técnica de actividad para ${ETIQUETAS_ROL[rolUsuario]}.`,
      };
    }
    const nombreModulo = getModuleTitle(moduloActual);
    return {
      title: `${nombreModulo} - ${ETIQUETAS_ROL[rolUsuario]}`,
      subtitle: `La vista de ${nombreModulo} para ${ETIQUETAS_ROL[rolUsuario]} estará disponible cuando el backend publique el contrato correspondiente.`,
    };
  }, [pathname, rolUsuario, moduloActual]);

  // 2. Guardia de sesión, usuario sin centro y aislamiento por rol
  useEffect(() => {
    if (estadoHidratacion === 'idle' || estadoHidratacion === 'cargando') {
      return;
    }

    if (estadoHidratacion === 'no_autenticado' || !usuario) {
      router.replace('/login?reason=session_expired');
      return;
    }

    if (requierePantallaSinCentro(usuario)) {
      router.replace('/sin-centro?reason=no_center');
      return;
    }

    const rolDeLaUrl = resolverRolDeRuta(pathname);
    if (rolDeLaUrl && rolDeLaUrl !== usuario.rol) {
      router.replace(resolveDefaultModulePath(usuario.rol));
      return;
    }

    if (pathname.startsWith('/jefa/usuarios') && usuario.rol !== 'JEFA') {
      router.replace(resolveDefaultModulePath(usuario.rol));
    }
  }, [estadoHidratacion, usuario, pathname, router]);

  // 3. Sincroniza título en HeaderPOA
  useEffect(() => {
    setTituloPantalla(metaActual.title);
  }, [metaActual.title, setTituloPantalla]);

  // Cierre por ESC de modales de seguridad
  useEffect(() => {
    if (!modalCambiarPasswordAbierto && !modalLogoutGlobalAbierto) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        cerrarModalCambiarPassword();
        cerrarModalLogoutGlobal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    modalCambiarPasswordAbierto,
    modalLogoutGlobalAbierto,
    cerrarModalCambiarPassword,
    cerrarModalLogoutGlobal,
  ]);

  const handleCerrarSesionActual = async () => {
    await cerrarSesion();
    router.replace('/login');
  };

  const handleConfirmarLogoutGlobal = async () => {
    await cerrarTodasLasSesiones();
    router.replace('/login');
  };

  const handleAbrirCambiarPassword = () => {
    setPassActual('');
    setPassNueva('');
    setPassConfirm('');
    setErrorPassword(null);
    abrirModalCambiarPassword();
  };

  const handleSubmitCambiarPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorPassword(null);

    const resultado = await cambiarPassword({
      password_actual: passActual,
      nueva_password: passNueva,
    });

    if (resultado.ok) {
      setPassActual('');
      setPassNueva('');
      setPassConfirm('');
      return;
    }

    if (
      resultado.error.statusCode === 401 ||
      resultado.error.violationCode === 'CREDENCIALES_INVALIDAS'
    ) {
      setErrorPassword({
        tipo: 'password_actual_incorrecta',
        mensaje: resultado.error.message,
      });
    } else if (
      resultado.error.statusCode === 400 ||
      resultado.error.violationCode === 'PASSWORD_DEBIL'
    ) {
      setErrorPassword({
        tipo: 'password_invalida',
        mensaje: resultado.error.message,
      });
    } else {
      setErrorPassword({
        tipo: 'error_red',
        mensaje: resultado.error.message,
      });
    }
  };

  // Espera estricta de hidratación antes de montar rutas privadas
  if (
    estadoHidratacion === 'idle' ||
    estadoHidratacion === 'cargando' ||
    !usuario ||
    requierePantallaSinCentro(usuario)
  ) {
    return (
      <div className="flex h-full items-center justify-center bg-slate-50 p-6 text-slate-600">
        <div role="status" aria-live="polite" className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
          <p className="text-sm font-semibold text-slate-600">
            Verificando sesión institucional...
          </p>
        </div>
      </div>
    );
  }

  const menuItems = getMenuItemsByRol(rolUsuario);
  const isActive = (path: string) =>
    pathname === path || pathname.startsWith(`${path}/`);
  const passwordValida = cumplePoliticaPassword(passActual, passNueva, passConfirm);

  return (
    <div className="flex h-full overflow-hidden bg-slate-50 font-sans text-slate-800">
      <aside className="z-20 flex w-36 flex-shrink-0 flex-col border-r border-slate-200 bg-white shadow-[4px_0_24px_rgba(0,0,0,0.02)]">
        <div className="flex flex-col items-center border-b border-slate-100 px-2 py-6">
          <div className="mb-3 flex h-20 w-24 items-center justify-center overflow-hidden rounded-2xl">
            {!logoError ? (
              <img
                src="/logo.png"
                alt="Logo SIMA"
                className="h-full w-full object-contain"
                onError={() => setLogoError(true)}
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#15274D] text-2xl font-black text-white shadow-md">
                SIMA
              </div>
            )}
          </div>
          <span className="px-1 text-center text-[11px] font-black leading-snug tracking-tight text-[#15274D]">
            Sistema Integral de Monitoreo de Auditorías
          </span>
        </div>

        <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-6">
          {menuItems.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.key}
                href={item.href}
                className={`group flex flex-col items-center justify-center rounded-xl px-2 py-3 transition-all ${
                  active
                    ? 'bg-indigo-50 font-bold text-indigo-700'
                    : 'font-medium text-slate-400 hover:bg-slate-50 hover:text-indigo-600'
                }`}
              >
                <svg
                  className={`mb-2 h-8 w-8 transition-transform group-hover:scale-110 ${
                    active ? 'text-indigo-600' : ''
                  }`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  {item.icon}
                </svg>
                <span className="text-center text-[11px] leading-tight">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </nav>

        {/* Controles rápidos de sesión (complemento mientras FE-UI-03 evoluciona HeaderPoa) */}
        <div className="space-y-1.5 border-t border-slate-100 px-2.5 py-3">
          <button
            type="button"
            onClick={handleAbrirCambiarPassword}
            className="w-full rounded-lg px-2 py-1.5 text-center text-[11px] font-bold text-slate-500 transition-colors hover:bg-indigo-50 hover:text-indigo-700"
          >
            Cambiar clave
          </button>
          <button
            type="button"
            onClick={abrirModalLogoutGlobal}
            className="w-full rounded-lg px-2 py-1.5 text-center text-[11px] font-bold text-amber-700 transition-colors hover:bg-amber-50"
          >
            Cerrar todas
          </button>
          <button
            type="button"
            disabled={estaCerrandoSesion}
            onClick={() => void handleCerrarSesionActual()}
            className="w-full rounded-lg px-2 py-1.5 text-center text-[11px] font-bold text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50"
          >
            {estaCerrandoSesion ? 'Saliendo...' : 'Cerrar sesión'}
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col bg-slate-50/50">
        <HeaderPOA />

        <main className="flex-1 overflow-y-auto p-10">
          <div className="mx-auto max-w-[1600px] space-y-8">
            {toastSeguridad && (
              <div
                role="status"
                aria-live="polite"
                className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900"
              >
                <span>{toastSeguridad}</span>
                <button
                  type="button"
                  onClick={limpiarToastSeguridad}
                  aria-label="Cerrar notificación"
                  className="font-bold text-emerald-700 hover:text-emerald-950"
                >
                  ✕
                </button>
              </div>
            )}

            {!soportaApi && (
              <aside
                role="status"
                className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900"
              >
                <p className="font-bold">
                  {ETIQUETAS_ROL[rolUsuario]}: módulo pendiente de integración con API
                </p>
                <p className="mt-1">{metaActual.subtitle}</p>
                <p className="mt-2">
                  El contrato OpenAPI disponible no define actualmente datos para este perfil y
                  módulo. No se presentan cifras de demostración como si fueran datos reales.
                </p>
              </aside>
            )}
            {children}
          </div>
        </main>
      </div>

      {/* Modal transitorio Cambiar Contraseña (conectado a auth.store; sustituible por FE-UI-03) */}
      {modalCambiarPasswordAbierto && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) cerrarModalCambiarPassword();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-7 py-5">
              <div>
                <span className="mb-1 inline-block rounded bg-indigo-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                  Seguridad de la cuenta
                </span>
                <h2 className="text-lg font-black text-[#15274D]">Cambiar contraseña</h2>
              </div>
              <button
                type="button"
                onClick={cerrarModalCambiarPassword}
                aria-label="Cerrar"
                className="rounded-lg p-1.5 text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            <form className="space-y-4 p-7" onSubmit={(e) => void handleSubmitCambiarPassword(e)}>
              {errorPassword && (
                <div
                  role="alert"
                  className={`rounded-xl border p-3.5 text-xs ${
                    errorPassword.tipo === 'password_invalida'
                      ? 'border-amber-300 bg-amber-50 text-amber-950'
                      : 'border-red-200 bg-red-50 text-red-900'
                  }`}
                >
                  <p className="font-bold">{errorPassword.mensaje}</p>
                </div>
              )}

              <div>
                <label
                  htmlFor="shell-pass-actual"
                  className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600"
                >
                  Contraseña actual *
                </label>
                <input
                  id="shell-pass-actual"
                  type="password"
                  required
                  autoComplete="current-password"
                  disabled={estaCambiandoPassword}
                  value={passActual}
                  onChange={(e) => setPassActual(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label
                  htmlFor="shell-pass-nueva"
                  className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600"
                >
                  Nueva contraseña *
                </label>
                <input
                  id="shell-pass-nueva"
                  type="password"
                  required
                  autoComplete="new-password"
                  disabled={estaCambiandoPassword}
                  value={passNueva}
                  onChange={(e) => setPassNueva(e.target.value)}
                  placeholder="Mínimo 10 caracteres, mayúscula, minúscula y número"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label
                  htmlFor="shell-pass-confirm"
                  className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600"
                >
                  Confirmar nueva contraseña *
                </label>
                <input
                  id="shell-pass-confirm"
                  type="password"
                  required
                  autoComplete="new-password"
                  disabled={estaCambiandoPassword}
                  value={passConfirm}
                  onChange={(e) => setPassConfirm(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <p className="rounded-xl border border-indigo-100 bg-indigo-50/70 p-3 text-[11px] text-indigo-900">
                Al confirmar, se cerrarán tus sesiones abiertas en otros dispositivos, pero
                mantendrás tu sesión actual iniciada.
              </p>

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-2">
                <button
                  type="button"
                  onClick={cerrarModalCambiarPassword}
                  className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!passwordValida || estaCambiandoPassword}
                  className="rounded-xl bg-indigo-600 px-6 py-2.5 text-xs font-bold text-white shadow-md hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  {estaCambiandoPassword ? 'Guardando...' : 'Actualizar contraseña'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal transitorio Confirmar Logout Global (sustituible por FE-UI-03) */}
      {modalLogoutGlobalAbierto && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) cerrarModalLogoutGlobal();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md overflow-hidden rounded-3xl border border-amber-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-amber-100 bg-amber-50 px-7 py-5">
              <div>
                <span className="mb-1 inline-block rounded bg-amber-200/70 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-900">
                  Revocación global
                </span>
                <h2 className="text-base font-black text-amber-950">
                  ¿Cerrar todas las sesiones?
                </h2>
              </div>
              <button
                type="button"
                onClick={cerrarModalLogoutGlobal}
                aria-label="Cerrar"
                className="rounded-lg p-1.5 text-amber-700 hover:text-amber-950"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 p-7">
              <p className="text-sm leading-relaxed text-slate-600">
                Se revocarán de inmediato todas las sesiones iniciadas con tu cuenta en cualquier
                dispositivo, <strong>incluyendo esta ventana</strong>.
              </p>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={cerrarModalLogoutGlobal}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={estaCerrandoSesion}
                  onClick={() => void handleConfirmarLogoutGlobal()}
                  className="rounded-xl bg-amber-600 px-5 py-2.5 text-xs font-bold text-white shadow-md hover:bg-amber-700 disabled:opacity-60"
                >
                  {estaCerrandoSesion ? 'Cerrando...' : 'Sí, cerrar todas'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
