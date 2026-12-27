'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { extraerErrorApi } from '@/services/api';
import { authService } from '@/services/auth.service';
import type {
  ErrorRecuperarPasswordUI,
  EstadoRecuperarPasswordUI,
  FormularioRecuperarPasswordProps,
} from '@/types/auth-contratos';

export default function RecuperarPasswordPage() {
  const [correo, setCorreo] = useState('');
  const [estado, setEstado] = useState<EstadoRecuperarPasswordUI>('formulario');
  const [error, setError] = useState<ErrorRecuperarPasswordUI | null>(null);
  const [mensajeConfirmacion, setMensajeConfirmacion] = useState<string | null>(null);

  const handleSubmit = async (correoIngresado: string) => {
    const normalizado = correoIngresado.trim().toLowerCase();
    setEstado('enviando');
    setError(null);

    try {
      const resp = await authService.solicitarRecuperacionPassword({
        correo: normalizado,
      });
      setMensajeConfirmacion(resp.mensaje);
      setEstado('enviado');
    } catch (err: unknown) {
      const errorApi = extraerErrorApi(err);
      setEstado('formulario');

      if (errorApi.statusCode === 400) {
        setError({
          tipo: 'formato_correo',
          mensaje:
            errorApi.message || 'Ingresa una dirección de correo electrónico válida.',
        });
      } else if (errorApi.statusCode === 429) {
        setError({
          tipo: 'limite_solicitudes',
          mensaje:
            errorApi.message ||
            'Demasiadas solicitudes recientes. Espera unos minutos antes de reintentar.',
        });
      } else {
        setError({
          tipo: 'error_red',
          mensaje:
            errorApi.message ||
            'Hubo un problema de comunicación con el servidor. Intenta nuevamente.',
        });
      }
    }
  };

  const handleIntentarOtro = () => {
    setCorreo('');
    setError(null);
    setMensajeConfirmacion(null);
    setEstado('formulario');
  };

  // Contrato tipado listo para inyectar a <FormularioRecuperarPassword {...propsVista} /> (FE-UI-01)
  const propsVista: FormularioRecuperarPasswordProps = {
    estado,
    error,
    mensajeConfirmacion,
    onSubmit: handleSubmit,
    onIntentarOtroCorreo: handleIntentarOtro,
  };

  const onFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void propsVista.onSubmit(correo);
  };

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
            <span className="inline-flex items-center rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-bold text-[#F6C453]">
              Recuperación Segura de Acceso
            </span>
            <h1 className="text-4xl font-black leading-[1.12] tracking-tight xl:text-5xl">
              Restablece tu cuenta sin comprometer tu seguridad
            </h1>
            <p className="text-base leading-relaxed text-slate-300">
              Nunca enviamos contraseñas por correo. Recibirás un enlace cifrado de un
              solo uso válido durante 30 minutos para definir una nueva clave personal.
            </p>
          </div>

          <div className="flex items-center justify-between border-t border-white/10 pt-5 text-xs text-slate-400">
            <span>Universidad de Guadalajara · Red de Contralorías</span>
            <span className="font-semibold text-slate-300">
              Protección de Identidad
            </span>
          </div>
        </section>

        <main className="flex flex-col justify-center bg-white p-6 sm:p-10 lg:col-span-6 xl:col-span-5">
          <div className="mx-auto w-full max-w-md space-y-6">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 transition-colors hover:text-indigo-600"
            >
              ← Volver a iniciar sesión
            </Link>

            {propsVista.estado === 'enviado' ? (
              <div role="status" aria-live="polite" className="space-y-5">
                <span className="inline-block rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                  Solicitud procesada
                </span>
                <h2 className="text-2xl font-black tracking-tight text-[#15274D]">
                  Revisa tu bandeja de entrada
                </h2>
                <p className="text-sm leading-relaxed text-slate-600">
                  {propsVista.mensajeConfirmacion ||
                    'Si el correo ingresado corresponde a una cuenta activa en SIMA, recibirás en unos momentos un enlace para restablecer tu contraseña.'}
                </p>
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900">
                  El enlace expirará en <strong>30 minutos</strong> y solo puede
                  utilizarse una vez.
                </div>
                <div className="flex flex-col gap-3 pt-2 sm:flex-row">
                  <Link
                    href="/login"
                    className="flex-1 rounded-xl bg-[#15274D] px-4 py-2.5 text-center text-sm font-bold text-white transition-colors hover:bg-indigo-700"
                  >
                    Ir a iniciar sesión
                  </Link>
                  <button
                    type="button"
                    onClick={propsVista.onIntentarOtroCorreo}
                    className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition-colors hover:bg-slate-50"
                  >
                    Intentar otro correo
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="space-y-2">
                  <h2 className="text-2xl font-black tracking-tight text-[#15274D] sm:text-3xl">
                    ¿Olvidaste tu contraseña?
                  </h2>
                  <p className="text-sm leading-relaxed text-slate-500">
                    Escribe el correo con el que accedes a SIMA y te enviaremos un enlace
                    temporal para restablecerla.
                  </p>
                </div>

                {propsVista.error &&
                  propsVista.error.tipo !== 'formato_correo' && (
                    <div
                      role="alert"
                      className={`rounded-xl border p-3.5 text-xs ${
                        propsVista.error.tipo === 'limite_solicitudes'
                          ? 'border-amber-300 bg-amber-50 text-amber-950'
                          : 'border-red-200 bg-red-50 text-red-900'
                      }`}
                    >
                      <p className="font-bold">{propsVista.error.mensaje}</p>
                    </div>
                  )}

                <form className="space-y-5" onSubmit={onFormSubmit}>
                  <div>
                    <label
                      htmlFor="correo-recuperacion"
                      className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600"
                    >
                      Correo institucional
                    </label>
                    <input
                      id="correo-recuperacion"
                      name="correo"
                      type="email"
                      required
                      autoComplete="email"
                      disabled={propsVista.estado === 'enviando'}
                      value={correo}
                      onChange={(e) => setCorreo(e.target.value)}
                      placeholder="nombre.apellido@academicos.udg.mx"
                      aria-invalid={propsVista.error?.tipo === 'formato_correo'}
                      className={`w-full rounded-xl border px-4 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60 ${
                        propsVista.error?.tipo === 'formato_correo'
                          ? 'border-red-300 bg-red-50/30'
                          : 'border-slate-200 bg-slate-50'
                      }`}
                    />
                    {propsVista.error?.tipo === 'formato_correo' && (
                      <p
                        role="alert"
                        className="mt-1.5 text-xs font-semibold text-red-600"
                      >
                        {propsVista.error.mensaje}
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={propsVista.estado === 'enviando'}
                    className="w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-200 transition-all hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-indigo-400"
                  >
                    {propsVista.estado === 'enviando'
                      ? 'Enviando solicitud...'
                      : 'Enviar enlace de recuperación'}
                  </button>
                </form>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
