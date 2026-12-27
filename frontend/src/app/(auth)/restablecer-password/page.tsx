'use client';

import { Suspense, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { extraerErrorApi } from '@/services/api';
import { authService } from '@/services/auth.service';
import type {
  EstadoRestablecerPasswordUI,
  FormularioRestablecerPasswordProps,
} from '@/types/auth-contratos';

function cumplePolitica(password: string, confirmacion: string): boolean {
  return (
    password.length >= 10 &&
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /\d/.test(password) &&
    password === confirmacion
  );
}

function RestablecerPasswordContent() {
  const searchParams = useSearchParams();
  // Captura el token al montar en estado de React antes de limpiar la URL (ADR-009)
  const [token] = useState<string>(() => searchParams.get('token')?.trim() ?? '');
  const [estado, setEstado] = useState<EstadoRestablecerPasswordUI>(() =>
    token ? 'validando' : 'expirado',
  );
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null);
  const [nuevaPassword, setNuevaPassword] = useState('');
  const [confirmacion, setConfirmacion] = useState('');

  useEffect(() => {
    // Limpieza inmediata de ?token= del historial y barra del navegador (ADR-009)
    if (typeof window !== 'undefined' && window.location.search) {
      window.history.replaceState({}, '', '/restablecer-password');
    }

    if (!token) {
      return;
    }

    let cancelado = false;

    void (async () => {
      try {
        const res = await authService.validarTokenRecuperacion({ token });
        if (!cancelado) {
          setEstado(res.valido ? 'valido' : 'expirado');
        }
      } catch {
        if (!cancelado) {
          setEstado('expirado');
        }
      }
    })();

    return () => {
      cancelado = true;
    };
  }, [token]);

  const handleSubmit = async (passwordNueva: string) => {
    setEstado('guardando');
    setErrorEnvio(null);

    try {
      await authService.restablecerPassword({
        token,
        nueva_password: passwordNueva,
      });
      setEstado('exito');
    } catch (err: unknown) {
      const errorApi = extraerErrorApi(err);
      if (
        errorApi.statusCode === 401 ||
        errorApi.violationCode === 'TOKEN_INVALIDO_O_EXPIRADO'
      ) {
        setEstado('expirado');
        return;
      }
      setEstado('valido');
      setErrorEnvio(errorApi.message);
    }
  };

  // Contrato tipado listo para <FormularioRestablecerPassword {...propsVista} /> (FE-UI-02)
  const propsVista: FormularioRestablecerPasswordProps = {
    estado,
    errorEnvio,
    onSubmit: handleSubmit,
  };

  const onFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void propsVista.onSubmit(nuevaPassword);
  };

  const passwordValida = cumplePolitica(nuevaPassword, confirmacion);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto bg-slate-50 font-sans text-slate-800 antialiased">
      <div className="grid min-h-full grid-cols-1 lg:grid-cols-12">
        <section className="relative hidden flex-col justify-between overflow-hidden bg-[#15274D] p-12 text-white lg:col-span-6 lg:flex xl:col-span-7 xl:p-16">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/15 bg-white/10 font-black">
              SIMA
            </div>
            <div>
              <span className="block text-lg font-black leading-none">SIMA</span>
              <span className="mt-1 block text-[11px] font-semibold uppercase tracking-widest text-indigo-200/90">
                Contraloría Universitaria
              </span>
            </div>
          </div>

          <div className="my-auto max-w-xl space-y-5 py-8">
            <span className="inline-flex items-center rounded-full border border-emerald-300/25 bg-emerald-400/15 px-3 py-1 text-xs font-bold text-emerald-300">
              Enlace de un solo uso
            </span>
            <h1 className="text-4xl font-black leading-[1.12] tracking-tight xl:text-5xl">
              Crea una nueva contraseña segura
            </h1>
            <p className="text-base leading-relaxed text-slate-300">
              Al guardar tu nueva contraseña, SIMA cerrará automáticamente cualquier
              sesión abierta en otros dispositivos y desbloqueará tu acceso.
            </p>
          </div>

          <div className="flex items-center justify-between border-t border-white/10 pt-5 text-xs text-slate-400">
            <span>Universidad de Guadalajara · Red de Contralorías</span>
            <span className="font-semibold text-slate-300">
              Protección de Credenciales
            </span>
          </div>
        </section>

        <main className="flex flex-col justify-center bg-white p-6 sm:p-10 lg:col-span-6 xl:col-span-5">
          <div className="mx-auto w-full max-w-md">
            {propsVista.estado === 'validando' && (
              <div role="status" aria-live="polite" className="space-y-4 py-10 text-center">
                <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
                <h2 className="text-xl font-black text-[#15274D]">
                  Verificando enlace de recuperación
                </h2>
                <p className="text-sm text-slate-500">
                  Estamos comprobando la vigencia de tu solicitud...
                </p>
              </div>
            )}

            {(propsVista.estado === 'valido' ||
              propsVista.estado === 'guardando') && (
              <div className="space-y-6">
                <div className="space-y-2">
                  <span className="inline-block rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                    Enlace verificado
                  </span>
                  <h2 className="text-2xl font-black tracking-tight text-[#15274D] sm:text-3xl">
                    Nueva contraseña
                  </h2>
                  <p className="text-sm text-slate-500">
                    Asegúrate de cumplir con todos los requisitos de seguridad
                    institucional.
                  </p>
                </div>

                {propsVista.errorEnvio && (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs font-semibold text-red-900"
                  >
                    {propsVista.errorEnvio}
                  </div>
                )}

                <form className="space-y-4" onSubmit={onFormSubmit}>
                  <div>
                    <label
                      htmlFor="reset-pass"
                      className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600"
                    >
                      Nueva contraseña
                    </label>
                    <input
                      id="reset-pass"
                      type="password"
                      required
                      autoComplete="new-password"
                      disabled={propsVista.estado === 'guardando'}
                      value={nuevaPassword}
                      onChange={(e) => setNuevaPassword(e.target.value)}
                      placeholder="Mínimo 10 caracteres"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="reset-pass-confirm"
                      className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600"
                    >
                      Confirmar contraseña
                    </label>
                    <input
                      id="reset-pass-confirm"
                      type="password"
                      required
                      autoComplete="new-password"
                      disabled={propsVista.estado === 'guardando'}
                      value={confirmacion}
                      onChange={(e) => setConfirmacion(e.target.value)}
                      placeholder="Repite tu nueva contraseña"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60"
                    />
                  </div>

                  <p className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
                    Requisitos: mínimo 10 caracteres, una mayúscula, una minúscula, al
                    menos un número y confirmación idéntica.
                  </p>

                  <button
                    type="submit"
                    disabled={!passwordValida || propsVista.estado === 'guardando'}
                    className="w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-200 transition-all hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
                  >
                    {propsVista.estado === 'guardando'
                      ? 'Actualizando contraseña...'
                      : 'Guardar nueva contraseña'}
                  </button>
                </form>
              </div>
            )}

            {propsVista.estado === 'expirado' && (
              <div role="alert" className="space-y-6 text-center">
                <span className="inline-block rounded-md border border-red-200 bg-red-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-red-700">
                  Enlace no disponible
                </span>
                <h2 className="text-2xl font-black text-[#15274D]">
                  Este enlace expiró o ya fue utilizado
                </h2>
                <p className="text-sm leading-relaxed text-slate-500">
                  Por seguridad, los enlaces de recuperación tienen una vigencia de 30
                  minutos y solo pueden emplearse una vez.
                </p>
                <div className="flex flex-col gap-2.5 pt-2">
                  <Link
                    href="/recuperar-password"
                    className="w-full rounded-xl bg-indigo-600 py-3 text-sm font-bold text-white shadow-md hover:bg-indigo-700"
                  >
                    Solicitar un nuevo enlace
                  </Link>
                  <Link
                    href="/login"
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
                  >
                    Volver a iniciar sesión
                  </Link>
                </div>
              </div>
            )}

            {propsVista.estado === 'exito' && (
              <div role="status" className="space-y-6 text-center">
                <span className="inline-block rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                  Restablecimiento completado
                </span>
                <h2 className="text-2xl font-black text-[#15274D]">
                  Tu contraseña ha sido actualizada
                </h2>
                <p className="text-sm leading-relaxed text-slate-500">
                  Cerramos todas tus sesiones anteriores por seguridad. Ya puedes acceder
                  a SIMA con tu nueva contraseña.
                </p>
                <Link
                  href="/login?reset=success"
                  className="inline-flex w-full items-center justify-center rounded-xl bg-[#15274D] py-3 text-sm font-bold text-white shadow-md hover:bg-indigo-700"
                >
                  Ir a iniciar sesión →
                </Link>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

export default function RestablecerPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-full items-center justify-center bg-slate-50 text-sm text-slate-500">
          Cargando restablecimiento...
        </div>
      }
    >
      <RestablecerPasswordContent />
    </Suspense>
  );
}
