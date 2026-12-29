'use client';

import { Suspense, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { resolverRutaInicioUsuario } from '@/modules/perfiles/role-menu';
import { extraerErrorApi } from '@/services/api';
import { adaptarInvitacionUI, authService } from '@/services/auth.service';
import { useAuthStore } from '@/store/auth.store';
import type { DetallesCentroOcupadoAuthDto } from '@/types/auth-api';
import type {
  DatosInvitacionUI,
  EstadoActivarCuentaUI,
  VistaActivarCuentaProps,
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

function extraerCentroOcupadoClave(detalles?: Record<string, unknown>): string | null {
  const d = detalles as DetallesCentroOcupadoAuthDto | undefined;
  return typeof d?.centro_clave === 'string' ? d.centro_clave : null;
}

function InvitacionPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const establecerSesionDirecta = useAuthStore(
    (state) => state.establecerSesionDirecta,
  );

  // Captura el token al montar en estado de React antes de limpiar la URL (ADR-009)
  const [token] = useState<string>(() => searchParams.get('token')?.trim() ?? '');
  const [estado, setEstado] = useState<EstadoActivarCuentaUI>(() =>
    token ? 'validando' : 'invalida',
  );
  const [invitacion, setInvitacion] = useState<DatosInvitacionUI | null>(null);
  const [centroOcupadoClave, setCentroOcupadoClave] = useState<string | null>(null);
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [confirmacion, setConfirmacion] = useState('');

  useEffect(() => {
    // Limpieza inmediata de ?token= del historial y barra del navegador (ADR-009)
    if (typeof window !== 'undefined' && window.location.search) {
      window.history.replaceState({}, '', '/invitacion');
    }

    if (!token) {
      return;
    }

    let cancelado = false;

    void (async () => {
      try {
        const dto = await authService.validarInvitacion({ token });
        if (!cancelado) {
          setInvitacion(adaptarInvitacionUI(dto));
          setEstado('valida');
        }
      } catch (err: unknown) {
        if (cancelado) return;
        const errorApi = extraerErrorApi(err);
        if (
          errorApi.statusCode === 409 ||
          errorApi.violationCode === 'CENTRO_CON_CONTRALOR_ACTIVO'
        ) {
          setCentroOcupadoClave(extraerCentroOcupadoClave(errorApi.detalles));
          setEstado('centro_ocupado');
        } else {
          setEstado('invalida');
        }
      }
    })();

    return () => {
      cancelado = true;
    };
  }, [token]);

  const handleSubmit = async (passwordPersonal: string) => {
    setEstado('activando');
    setErrorEnvio(null);

    try {
      const resp = await authService.aceptarInvitacion({
        token,
        password: passwordPersonal,
      });
      const usuarioUI = establecerSesionDirecta(resp.usuario);
      router.replace(resolverRutaInicioUsuario(usuarioUI));
    } catch (err: unknown) {
      const errorApi = extraerErrorApi(err);
      if (
        errorApi.statusCode === 409 ||
        errorApi.violationCode === 'CENTRO_CON_CONTRALOR_ACTIVO'
      ) {
        setCentroOcupadoClave(
          extraerCentroOcupadoClave(errorApi.detalles) ??
            invitacion?.centro?.clave ??
            null,
        );
        setEstado('centro_ocupado');
        return;
      }

      if (
        errorApi.statusCode === 401 ||
        errorApi.violationCode === 'TOKEN_INVALIDO_O_EXPIRADO'
      ) {
        setEstado('invalida');
        return;
      }

      setEstado('valida');
      setErrorEnvio(errorApi.message);
    }
  };

  // Contrato tipado listo para <VistaActivarCuenta {...propsVista} /> (FE-UI-02)
  const propsVista: VistaActivarCuentaProps = {
    estado,
    invitacion,
    centroOcupadoClave,
    errorEnvio,
    onSubmit: handleSubmit,
  };

  const onFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void propsVista.onSubmit(password);
  };

  const passwordValida = cumplePolitica(password, confirmacion);
  const mostrarCentro =
    propsVista.invitacion && propsVista.invitacion.rol !== 'JEFA';
  const esSinCentro =
    mostrarCentro && propsVista.invitacion?.centro === null;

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
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-bold text-[#F6C453]">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              Invitación Oficial de Registro
            </span>
            <h1 className="text-4xl font-black leading-[1.12] tracking-tight xl:text-5xl">
              Te damos la bienvenida a la red SIMA
            </h1>
            <p className="text-base leading-relaxed text-slate-300">
              Tu alta fue autorizada dentro de la Red de Contralorías Universitarias.
              Crea tu contraseña personal para activar tu acceso e ingresar
              automáticamente a tu espacio de trabajo.
            </p>
          </div>

          <div className="flex items-center justify-between border-t border-white/10 pt-5 text-xs text-slate-400">
            <span>Universidad de Guadalajara · Red de Contralorías</span>
            <span className="font-semibold text-slate-300">Alta por Invitación</span>
          </div>
        </section>

        <main className="flex flex-col justify-center bg-white p-6 sm:p-10 lg:col-span-6 xl:col-span-5">
          <div className="mx-auto w-full max-w-md">
            {propsVista.estado === 'validando' && (
              <div role="status" aria-live="polite" className="space-y-4 py-10 text-center">
                <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
                <h2 className="text-xl font-black text-[#15274D]">
                  Verificando tu invitación
                </h2>
                <p className="text-sm text-slate-500">
                  Estamos consultando los datos de tu registro en SIMA...
                </p>
              </div>
            )}

            {(propsVista.estado === 'valida' ||
              propsVista.estado === 'activando') &&
              propsVista.invitacion && (
                <div className="space-y-5">
                  <div className="space-y-2">
                    <span className="inline-block rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                      Invitación verificada
                    </span>
                    <h2 className="text-2xl font-black tracking-tight text-[#15274D] sm:text-3xl">
                      Activa tu cuenta
                    </h2>
                    <p className="text-sm text-slate-500">
                      Verifica tus datos asignados y establece tu contraseña de acceso.
                    </p>
                  </div>

                  <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex items-center gap-3 border-b border-slate-200/80 pb-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#15274D] text-xs font-bold text-white">
                        {propsVista.invitacion.iniciales}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-800">
                          {propsVista.invitacion.nombreCompleto}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {propsVista.invitacion.correo}
                        </p>
                      </div>
                    </div>

                    <div
                      className={`grid gap-3 text-xs ${
                        mostrarCentro ? 'grid-cols-2' : 'grid-cols-1'
                      }`}
                    >
                      <div>
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Rol asignado
                        </span>
                        <span className="mt-1 inline-block rounded border border-indigo-100 bg-indigo-50 px-2 py-0.5 font-bold text-indigo-700">
                          {propsVista.invitacion.rolEtiqueta}
                        </span>
                      </div>

                      {mostrarCentro && (
                        <div>
                          <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Centro Universitario
                          </span>
                          <span
                            className={`mt-1 inline-block rounded border px-2 py-0.5 font-bold ${
                              propsVista.invitacion.centro
                                ? 'border-slate-200 bg-white text-slate-800'
                                : 'border-amber-200 bg-amber-50 text-amber-800'
                            }`}
                          >
                            {propsVista.invitacion.centro?.clave ??
                              'Sin centro asignado'}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {esSinCentro && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                      Tu cuenta iniciará <strong>sin plantel asignado</strong>. Al activar
                      ingresarás a una vista de espera hasta que Jefatura te vincule a un
                      Centro Universitario.
                    </div>
                  )}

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
                        htmlFor="inv-password"
                        className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600"
                      >
                        Contraseña personal
                      </label>
                      <input
                        id="inv-password"
                        type="password"
                        required
                        autoComplete="new-password"
                        disabled={propsVista.estado === 'activando'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Mínimo 10 caracteres"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="inv-password-confirm"
                        className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600"
                      >
                        Confirmar contraseña
                      </label>
                      <input
                        id="inv-password-confirm"
                        type="password"
                        required
                        autoComplete="new-password"
                        disabled={propsVista.estado === 'activando'}
                        value={confirmacion}
                        onChange={(e) => setConfirmacion(e.target.value)}
                        placeholder="Repite tu contraseña"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60"
                      />
                    </div>

                    <p className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
                      Requisitos: mínimo 10 caracteres, una mayúscula, una minúscula, un
                      número y confirmación idéntica. Vigencia de invitación hasta{' '}
                      <strong>{propsVista.invitacion.expiraEnTexto}</strong>.
                    </p>

                    <button
                      type="submit"
                      disabled={!passwordValida || propsVista.estado === 'activando'}
                      className="w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-200 transition-all hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
                    >
                      {propsVista.estado === 'activando'
                        ? 'Activando tu cuenta...'
                        : 'Activar cuenta y entrar a SIMA'}
                    </button>
                  </form>
                </div>
              )}

            {propsVista.estado === 'centro_ocupado' && (
              <div role="alert" className="space-y-6 text-center">
                <span className="inline-block rounded-md border border-red-200 bg-red-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-red-700">
                  Centro Universitario ocupado
                </span>
                <h2 className="text-2xl font-black text-[#15274D]">
                  El plantel ya cuenta con un Contralor Titular
                </h2>
                <p className="text-sm leading-relaxed text-slate-500">
                  Mientras esta invitación se encontraba pendiente, el centro{' '}
                  <strong className="text-slate-700">
                    {propsVista.centroOcupadoClave ?? 'asignado'}
                  </strong>{' '}
                  recibió otra asignación activa. Contacta a la{' '}
                  <strong className="text-slate-700">Jefatura de Auditoría</strong> para
                  actualizar tu adscripción.
                </p>
                <Link
                  href="/login"
                  className="inline-block w-full rounded-xl bg-[#15274D] py-3 text-sm font-bold text-white hover:bg-indigo-700"
                >
                  Ir a iniciar sesión
                </Link>
              </div>
            )}

            {propsVista.estado === 'invalida' && (
              <div role="alert" className="space-y-6 text-center">
                <span className="inline-block rounded-md border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-700">
                  Invitación no disponible
                </span>
                <h2 className="text-2xl font-black text-[#15274D]">
                  Este enlace expiró o fue revocado
                </h2>
                <p className="text-sm leading-relaxed text-slate-500">
                  Las invitaciones de SIMA tienen una vigencia de 72 horas, son de un
                  solo uso y pueden ser revocadas. Solicita que te reenvíen una nueva
                  invitación a tu correo institucional.
                </p>
                <Link
                  href="/login"
                  className="inline-block w-full rounded-xl bg-[#15274D] py-3 text-sm font-bold text-white hover:bg-indigo-700"
                >
                  Ir a iniciar sesión
                </Link>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

export default function InvitacionPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-full items-center justify-center bg-slate-50 text-sm text-slate-500">
          Cargando invitación...
        </div>
      }
    >
      <InvitacionPageContent />
    </Suspense>
  );
}
