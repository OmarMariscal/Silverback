'use client';

import { Suspense, useEffect, useState, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { resolveDefaultModulePath } from '@/modules/perfiles/role-menu';
import { requierePantallaSinCentro } from '@/services/auth.service';
import { useAuthStore } from '@/store/auth.store';
import type {
  ErrorCambiarPasswordUI,
  VistaSinCentroProps,
} from '@/types/auth-contratos';

function cumplePolitica(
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

function SinCentroContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const usuario = useAuthStore((state) => state.usuario);
  const estadoHidratacion = useAuthStore((state) => state.estadoHidratacion);
  const estaCerrandoSesion = useAuthStore((state) => state.estaCerrandoSesion);
  const estaCambiandoPassword = useAuthStore(
    (state) => state.estaCambiandoPassword,
  );
  const toastSeguridad = useAuthStore((state) => state.toastSeguridad);
  const hidratarSesion = useAuthStore((state) => state.hidratarSesion);
  const cambiarPassword = useAuthStore((state) => state.cambiarPassword);
  const cerrarSesion = useAuthStore((state) => state.cerrarSesion);
  const limpiarToastSeguridad = useAuthStore(
    (state) => state.limpiarToastSeguridad,
  );

  const [estaVerificando, setEstaVerificando] = useState(false);
  const [mostrarAvisoSinCambios, setMostrarAvisoSinCambios] = useState(false);
  const [modalPasswordAbierto, setModalPasswordAbierto] = useState(false);
  const [passActual, setPassActual] = useState('');
  const [passNueva, setPassNueva] = useState('');
  const [passConfirm, setPassConfirm] = useState('');
  const [errorPassword, setErrorPassword] = useState<ErrorCambiarPasswordUI | null>(
    null,
  );

  const fueRedirigido403 = searchParams.get('reason') === 'no_center';

  useEffect(() => {
    if (estadoHidratacion === 'idle') {
      void hidratarSesion();
    }
  }, [estadoHidratacion, hidratarSesion]);

  useEffect(() => {
    if (estadoHidratacion === 'idle' || estadoHidratacion === 'cargando') {
      return;
    }

    if (estadoHidratacion === 'no_autenticado' || !usuario) {
      router.replace('/login?reason=session_expired');
      return;
    }

    if (!requierePantallaSinCentro(usuario)) {
      router.replace(resolveDefaultModulePath(usuario.rol));
    }
  }, [estadoHidratacion, usuario, router]);

  const handleVerificarAsignacion = async () => {
    setEstaVerificando(true);
    setMostrarAvisoSinCambios(false);

    const usuarioActualizado = await hidratarSesion(true);
    setEstaVerificando(false);

    if (!usuarioActualizado) {
      router.replace('/login?reason=session_expired');
      return;
    }

    if (!requierePantallaSinCentro(usuarioActualizado)) {
      router.replace(resolveDefaultModulePath(usuarioActualizado.rol));
      return;
    }

    setMostrarAvisoSinCambios(true);
  };

  const handleCerrarSesion = async () => {
    await cerrarSesion();
    router.replace('/login');
  };

  const handleAbrirCambiarPassword = () => {
    setPassActual('');
    setPassNueva('');
    setPassConfirm('');
    setErrorPassword(null);
    setModalPasswordAbierto(true);
  };

  const handleSubmitCambiarPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorPassword(null);

    const res = await cambiarPassword({
      password_actual: passActual,
      nueva_password: passNueva,
    });

    if (res.ok) {
      setModalPasswordAbierto(false);
      setPassActual('');
      setPassNueva('');
      setPassConfirm('');
      return;
    }

    if (
      res.error.statusCode === 401 ||
      res.error.violationCode === 'CREDENCIALES_INVALIDAS'
    ) {
      setErrorPassword({
        tipo: 'password_actual_incorrecta',
        mensaje: res.error.message,
      });
    } else if (
      res.error.statusCode === 400 ||
      res.error.violationCode === 'PASSWORD_DEBIL'
    ) {
      setErrorPassword({
        tipo: 'password_invalida',
        mensaje: res.error.message,
      });
    } else {
      setErrorPassword({
        tipo: 'error_red',
        mensaje: res.error.message,
      });
    }
  };

  if (
    estadoHidratacion === 'idle' ||
    estadoHidratacion === 'cargando' ||
    !usuario ||
    !requierePantallaSinCentro(usuario)
  ) {
    return (
      <div className="flex h-full items-center justify-center bg-slate-50 p-6">
        <div role="status" className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
          <p className="text-sm font-semibold text-slate-600">
            Verificando estado de adscripción...
          </p>
        </div>
      </div>
    );
  }

  const rolOperativo: 'CONTRALOR' | 'AUDITOR' =
    usuario.rol === 'AUDITOR' ? 'AUDITOR' : 'CONTRALOR';

  // Contrato tipado listo para <VistaSinCentro {...propsVista} /> (FE-UI-02)
  const propsVista: VistaSinCentroProps = {
    nombreUsuario: usuario.nombreCompleto,
    inicialesUsuario: usuario.iniciales,
    rol: rolOperativo,
    rolEtiqueta: usuario.rolEtiqueta,
    fueRedirigido403,
    estaVerificando,
    mostrarAvisoSinCambios,
    estaCerrandoSesion,
    toastMensaje: toastSeguridad,
    onCerrarToast: limpiarToastSeguridad,
    onVerificarAsignacion: handleVerificarAsignacion,
    onAbrirCambiarPassword: handleAbrirCambiarPassword,
    onCerrarSesion: handleCerrarSesion,
  };

  const passwordValida = cumplePolitica(passActual, passNueva, passConfirm);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-slate-50 font-sans text-slate-800 antialiased">
      <header className="flex h-20 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-6 sm:px-10">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#15274D] text-xs font-black text-white">
            SIMA
          </div>
          <div>
            <span className="block text-base font-black leading-none text-[#15274D]">
              SIMA
            </span>
            <span className="block text-[11px] font-semibold text-slate-500">
              Sistema Integral de Monitoreo de Auditorías
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3.5">
          <div className="hidden text-right sm:block">
            <p className="text-sm font-bold text-slate-800">
              {propsVista.nombreUsuario}
            </p>
            <p className="text-xs font-medium text-amber-700">
              {propsVista.rol === 'AUDITOR' ? 'Auditor' : 'Contralor'} · Sin centro
              asignado
            </p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-indigo-200 bg-indigo-50 text-xs font-black text-indigo-700">
            {propsVista.inicialesUsuario}
          </div>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center p-6">
        <div className="w-full max-w-xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="h-1.5 w-full bg-gradient-to-r from-[#15274D] via-[#E5A93B] to-amber-400" />

          <div className="space-y-6 p-8 text-center sm:p-10">
            {propsVista.toastMensaje && (
              <div
                role="status"
                className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-left text-xs font-semibold text-emerald-900"
              >
                <span>{propsVista.toastMensaje}</span>
                <button
                  type="button"
                  onClick={propsVista.onCerrarToast}
                  className="font-bold text-emerald-700"
                >
                  ✕
                </button>
              </div>
            )}

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">
                  <span className="h-2 w-2 rounded-full bg-amber-500" />
                  Cuenta activa · En transición de plantel
                </span>
                <span className="inline-flex items-center rounded-full border border-indigo-100 bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-700">
                  {propsVista.rolEtiqueta}
                </span>
              </div>

              <h1 className="pt-1 text-2xl font-black tracking-tight text-[#15274D]">
                Aún no tienes un Centro Universitario asignado
              </h1>
              <p className="mx-auto max-w-md text-sm leading-relaxed text-slate-500">
                Tu cuenta se encuentra activa, pero actualmente no está vinculada a
                ningún plantel. En cuanto la{' '}
                <strong className="text-slate-700">Jefatura de Auditoría</strong> te
                asigne un centro, tus módulos operativos se habilitarán automáticamente.
              </p>
            </div>

            {propsVista.fueRedirigido403 && (
              <div
                role="alert"
                className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-left text-xs text-amber-950"
              >
                El acceso a <strong>Dashboard, Actividades y POA</strong> permanece
                restringido hasta contar con un Centro Universitario asignado.
              </div>
            )}

            {propsVista.mostrarAvisoSinCambios && (
              <div
                role="status"
                className="rounded-xl border border-indigo-200 bg-indigo-50 p-3.5 text-left text-xs text-indigo-950"
              >
                <strong>Sin cambios por ahora:</strong> tu cuenta continúa pendiente de
                adscripción. Vuelve a verificar en cuanto recibas confirmación de
                Jefatura.
              </div>
            )}

            <div className="flex flex-col items-center justify-center gap-2.5 pt-2 sm:flex-row">
              <button
                type="button"
                disabled={propsVista.estaVerificando}
                onClick={() => void propsVista.onVerificarAsignacion()}
                className="w-full rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-indigo-200 transition-all hover:bg-indigo-700 disabled:bg-indigo-400 sm:w-auto"
              >
                {propsVista.estaVerificando
                  ? 'Verificando...'
                  : 'Verificar asignación'}
              </button>

              <button
                type="button"
                onClick={propsVista.onAbrirCambiarPassword}
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition-colors hover:bg-slate-50 sm:w-auto"
              >
                Cambiar contraseña
              </button>

              <button
                type="button"
                disabled={propsVista.estaCerrandoSesion}
                onClick={() => void propsVista.onCerrarSesion()}
                className="w-full rounded-xl bg-[#15274D] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-slate-800 disabled:opacity-60 sm:w-auto"
              >
                {propsVista.estaCerrandoSesion ? 'Saliendo...' : 'Cerrar sesión'}
              </button>
            </div>
          </div>
        </div>
      </main>

      {modalPasswordAbierto && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalPasswordAbierto(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-7 py-5">
              <h2 className="text-lg font-black text-[#15274D]">Cambiar contraseña</h2>
              <button
                type="button"
                onClick={() => setModalPasswordAbierto(false)}
                aria-label="Cerrar"
                className="rounded-lg p-1.5 text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            <form
              className="space-y-4 p-7"
              onSubmit={(e) => void handleSubmitCambiarPassword(e)}
            >
              {errorPassword && (
                <div
                  role="alert"
                  className={`rounded-xl border p-3.5 text-xs font-bold ${
                    errorPassword.tipo === 'password_invalida'
                      ? 'border-amber-300 bg-amber-50 text-amber-950'
                      : 'border-red-200 bg-red-50 text-red-900'
                  }`}
                >
                  {errorPassword.mensaje}
                </div>
              )}

              <div>
                <label
                  htmlFor="sc-pass-actual"
                  className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600"
                >
                  Contraseña actual *
                </label>
                <input
                  id="sc-pass-actual"
                  type="password"
                  required
                  autoComplete="current-password"
                  disabled={estaCambiandoPassword}
                  value={passActual}
                  onChange={(e) => setPassActual(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label
                  htmlFor="sc-pass-nueva"
                  className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600"
                >
                  Nueva contraseña *
                </label>
                <input
                  id="sc-pass-nueva"
                  type="password"
                  required
                  autoComplete="new-password"
                  disabled={estaCambiandoPassword}
                  value={passNueva}
                  onChange={(e) => setPassNueva(e.target.value)}
                  placeholder="Mínimo 10 caracteres, mayúscula, minúscula y número"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label
                  htmlFor="sc-pass-confirm"
                  className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600"
                >
                  Confirmar nueva contraseña *
                </label>
                <input
                  id="sc-pass-confirm"
                  type="password"
                  required
                  autoComplete="new-password"
                  disabled={estaCambiandoPassword}
                  value={passConfirm}
                  onChange={(e) => setPassConfirm(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-2">
                <button
                  type="button"
                  onClick={() => setModalPasswordAbierto(false)}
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
    </div>
  );
}

export default function SinCentroPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-full items-center justify-center bg-slate-50 text-sm text-slate-500">
          Cargando vista de transición...
        </div>
      }
    >
      <SinCentroContent />
    </Suspense>
  );
}
