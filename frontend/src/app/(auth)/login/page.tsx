'use client';

import { Suspense, useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { resolverRutaInicioUsuario } from '@/modules/perfiles/role-menu';
import { esModoMockPrism } from '@/services/api';
import { requierePantallaSinCentro } from '@/services/auth.service';
import { useAuthStore } from '@/store/auth.store';
import type { DetallesCuentaBloqueadaDto } from '@/types/auth-api';
import type {
  BannerLoginUI,
  FormularioLoginProps,
  LoginFormValuesUI,
} from '@/types/auth-contratos';

function extraerMinutosBloqueo(detalles?: Record<string, unknown>): number {
  const d = detalles as DetallesCuentaBloqueadaDto | undefined;
  return typeof d?.minutos_restantes === 'number' && d.minutos_restantes > 0
    ? d.minutos_restantes
    : 15;
}

function esRutaInternaSegura(nextParam: string | null): string | null {
  if (!nextParam) return null;
  if (!nextParam.startsWith('/') || nextParam.startsWith('//')) return null;
  if (nextParam.startsWith('/login')) return null;
  return nextParam;
}

function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const estadoHidratacion = useAuthStore((state) => state.estadoHidratacion);
  const estaAutenticando = useAuthStore((state) => state.estaAutenticando);
  const hidratarSesion = useAuthStore((state) => state.hidratarSesion);
  const iniciarSesion = useAuthStore((state) => state.iniciarSesion);

  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');
  const [recordarDispositivo, setRecordarDispositivo] = useState(false);
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [bannerAccion, setBannerAccion] = useState<BannerLoginUI | null>(null);
  const [bannerQueryDescartado, setBannerQueryDescartado] = useState(false);

  const bannerInicialQuery = useMemo<BannerLoginUI | null>(() => {
    if (bannerQueryDescartado) return null;
    if (searchParams.get('reset') === 'success') {
      return {
        tipo: 'reset_exitoso',
        titulo: 'Contraseña actualizada',
        mensaje:
          'Tu nueva contraseña se guardó correctamente. Inicia sesión para continuar.',
      };
    }
    const reason = searchParams.get('reason');
    if (reason === 'inactive') {
      return {
        tipo: 'cuenta_inactiva',
        titulo: 'Cuenta inhabilitada',
        mensaje:
          'Tu cuenta se encuentra dada de baja en SIMA. Contacta a la Jefatura de Auditoría.',
      };
    }
    if (reason === 'session_expired') {
      return {
        tipo: 'sesion_expirada',
        titulo: 'Tu sesión finalizó',
        mensaje:
          'Por seguridad o por cambios en tu cuenta, vuelve a ingresar tus credenciales.',
      };
    }
    return null;
  }, [searchParams, bannerQueryDescartado]);

  const bannerActivo = bannerAccion ?? bannerInicialQuery;
  const destinoSolicitado = esRutaInternaSegura(searchParams.get('next'));
  const tieneMotivoExplicito =
    searchParams.has('reason') || searchParams.has('reset');

  // Si `sb_access_token` (15m, Path=/) expiró pero existe `sb_refresh_token` (7d/30d, Path=/api/v1/auth),
  // recupera silenciosamente la sesión contra NestJS sin obligar a reingresar credenciales.
  useEffect(() => {
    if (
      esModoMockPrism() ||
      tieneMotivoExplicito ||
      estadoHidratacion !== 'idle'
    ) {
      return;
    }

    let cancelado = false;
    void hidratarSesion().then((usuarioRecuperado) => {
      if (cancelado || !usuarioRecuperado) return;
      if (requierePantallaSinCentro(usuarioRecuperado)) {
        router.replace('/sin-centro');
        return;
      }
      router.replace(
        destinoSolicitado ?? resolverRutaInicioUsuario(usuarioRecuperado),
      );
    });

    return () => {
      cancelado = true;
    };
  }, [
    estadoHidratacion,
    tieneMotivoExplicito,
    hidratarSesion,
    destinoSolicitado,
    router,
  ]);

  const handleLogin = async (datos: LoginFormValuesUI) => {
    setBannerQueryDescartado(true);
    setBannerAccion(null);

    const resultado = await iniciarSesion({
      correo: datos.correo,
      password: datos.password,
      recordar_dispositivo: datos.recordarDispositivo,
    });

    if (resultado.ok) {
      if (requierePantallaSinCentro(resultado.usuario)) {
        router.replace('/sin-centro');
        return;
      }
      router.replace(
        destinoSolicitado ?? resolverRutaInicioUsuario(resultado.usuario),
      );
      return;
    }

    const { statusCode, violationCode, message, detalles } = resultado.error;
    if (statusCode === 429 || violationCode === 'CUENTA_BLOQUEADA_TEMPORALMENTE') {
      setBannerAccion({
        tipo: 'cuenta_bloqueada',
        titulo: 'Acceso bloqueado temporalmente',
        mensaje: message,
        minutosRestantes: extraerMinutosBloqueo(detalles),
      });
    } else if (violationCode === 'CUENTA_INACTIVA') {
      setBannerAccion({
        tipo: 'cuenta_inactiva',
        titulo: 'Cuenta inhabilitada',
        mensaje: message,
      });
    } else if (statusCode === 401 || violationCode === 'CREDENCIALES_INVALIDAS') {
      setBannerAccion({
        tipo: 'credenciales_invalidas',
        titulo: 'Credenciales incorrectas',
        mensaje:
          'El correo o la contraseña no coinciden. Verifica tus datos e intenta nuevamente.',
      });
    } else {
      setBannerAccion({
        tipo: 'error_general',
        titulo: 'No se pudo iniciar sesión',
        mensaje: message,
      });
    }
  };

  // Contrato tipado listo para inyectar a <FormularioLogin {...propsFormulario} /> (FE-UI-01)
  const propsFormulario: FormularioLoginProps = {
    estaCargando: estaAutenticando,
    banner: bannerActivo,
    onSubmit: handleLogin,
    onLimpiarBanner: () => {
      setBannerAccion(null);
      setBannerQueryDescartado(true);
    },
  };

  const onFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void propsFormulario.onSubmit({
      correo,
      password,
      recordarDispositivo,
    });
  };

  const esErrorCredenciales =
    propsFormulario.banner?.tipo === 'credenciales_invalidas';

  return (
    <div className="min-h-0 flex-1 overflow-y-auto bg-slate-50 font-sans text-slate-800 antialiased">
      <div className="grid min-h-full grid-cols-1 lg:grid-cols-12">
        {/* Panel institucional SIMA */}
        <section className="relative hidden flex-col justify-between overflow-hidden bg-[#15274D] p-12 text-white lg:col-span-6 lg:flex xl:col-span-7 xl:p-16">
          <div className="relative z-10 flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/15 bg-white/10 p-2 font-black text-white shadow-lg">
              SIMA
            </div>
            <div>
              <span className="block text-lg font-black leading-none tracking-tight">
                SIMA
              </span>
              <span className="mt-1 block text-[11px] font-semibold uppercase tracking-widest text-indigo-200/90">
                Contraloría Universitaria
              </span>
            </div>
          </div>

          <div className="relative z-10 my-auto max-w-xl space-y-6 py-8">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-bold text-[#F6C453]">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              Red Universitaria de Auditoría
            </span>
            <h1 className="text-4xl font-black leading-[1.12] tracking-tight xl:text-5xl">
              Sistema Integral de Monitoreo de Auditorías
            </h1>
            <p className="text-base leading-relaxed text-slate-300">
              Centraliza la planeación del POA, el seguimiento de evidencias y la
              emisión de dictámenes con trazabilidad inmutable por Centro Universitario.
            </p>
          </div>

          <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-5 text-xs text-slate-400">
            <span>Universidad de Guadalajara · Red de Contralorías</span>
            <span className="font-semibold text-slate-300">Acceso Restringido</span>
          </div>
        </section>

        {/* Formulario de acceso */}
        <main className="flex flex-col justify-center bg-white p-6 sm:p-10 lg:col-span-6 xl:col-span-5">
          <div className="mx-auto w-full max-w-md space-y-6">
            <div className="space-y-2">
              <h2 className="text-2xl font-black tracking-tight text-[#15274D] sm:text-3xl">
                Iniciar sesión
              </h2>
              <p className="text-sm text-slate-500">
                Ingresa tus credenciales institucionales para acceder a tu espacio de
                trabajo.
              </p>
            </div>

            {propsFormulario.banner && (
              <div
                role={
                  propsFormulario.banner.tipo === 'reset_exitoso' ||
                  propsFormulario.banner.tipo === 'sesion_expirada'
                    ? 'status'
                    : 'alert'
                }
                aria-live="polite"
                className={`rounded-xl border p-3.5 text-xs ${
                  propsFormulario.banner.tipo === 'reset_exitoso'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : propsFormulario.banner.tipo === 'sesion_expirada'
                      ? 'border-indigo-200 bg-indigo-50 text-indigo-900'
                      : propsFormulario.banner.tipo === 'cuenta_bloqueada'
                        ? 'border-amber-300 bg-amber-50 text-amber-950'
                        : 'border-red-200 bg-red-50 text-red-900'
                }`}
              >
                {propsFormulario.banner.titulo && (
                  <p className="font-bold">{propsFormulario.banner.titulo}</p>
                )}
                <p className="mt-0.5">
                  {propsFormulario.banner.tipo === 'cuenta_bloqueada' ? (
                    <>
                      Se detectaron demasiados intentos fallidos. Espera{' '}
                      <strong>
                        {propsFormulario.banner.minutosRestantes ?? 15} minutos
                      </strong>{' '}
                      o{' '}
                      <Link
                        href="/recuperar-password"
                        className="font-bold underline hover:text-indigo-700"
                      >
                        restablece tu contraseña
                      </Link>
                      .
                    </>
                  ) : (
                    propsFormulario.banner.mensaje
                  )}
                </p>
              </div>
            )}

            <form className="space-y-5" onSubmit={onFormSubmit}>
              <div>
                <label
                  htmlFor="login-email"
                  className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600"
                >
                  Correo institucional
                </label>
                <input
                  id="login-email"
                  name="correo"
                  type="email"
                  required
                  autoComplete="email"
                  disabled={propsFormulario.estaCargando}
                  value={correo}
                  onChange={(e) => setCorreo(e.target.value)}
                  placeholder="nombre.apellido@academicos.udg.mx"
                  className={`w-full rounded-xl border px-4 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-60 ${
                    esErrorCredenciales
                      ? 'border-red-300 bg-red-50/30'
                      : 'border-slate-200 bg-slate-50'
                  }`}
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-bold uppercase tracking-wider text-slate-600"
                  >
                    Contraseña
                  </label>
                  <Link
                    href="/recuperar-password"
                    className="text-xs font-bold text-indigo-600 transition-colors hover:text-indigo-800"
                  >
                    ¿Olvidaste tu contraseña?
                  </Link>
                </div>
                <div className="relative">
                  <input
                    id="login-password"
                    name="password"
                    type={mostrarPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    disabled={propsFormulario.estaCargando}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className={`w-full rounded-xl border py-2.5 pl-4 pr-16 text-sm text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-60 ${
                      esErrorCredenciales
                        ? 'border-red-300 bg-red-50/30'
                        : 'border-slate-200 bg-slate-50'
                    }`}
                  />
                  <button
                    type="button"
                    aria-pressed={mostrarPassword}
                    aria-label={
                      mostrarPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'
                    }
                    onClick={() => setMostrarPassword((prev) => !prev)}
                    className="absolute right-3 top-2.5 rounded-lg px-2 py-0.5 text-xs font-bold text-slate-500 hover:text-indigo-600"
                  >
                    {mostrarPassword ? 'Ocultar' : 'Ver'}
                  </button>
                </div>
              </div>

              <label className="flex cursor-pointer select-none items-center gap-2.5 text-xs font-medium text-slate-600">
                <input
                  type="checkbox"
                  name="recordar_dispositivo"
                  disabled={propsFormulario.estaCargando}
                  checked={recordarDispositivo}
                  onChange={(e) => setRecordarDispositivo(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 disabled:opacity-60"
                />
                <span>Mantener sesión iniciada en este dispositivo</span>
              </label>

              <button
                type="submit"
                disabled={propsFormulario.estaCargando}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-200 transition-all hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-indigo-400 disabled:shadow-none"
              >
                {propsFormulario.estaCargando
                  ? 'Verificando credenciales...'
                  : 'Entrar a SIMA'}
              </button>
            </form>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-4 text-xs leading-relaxed text-slate-500">
              <strong className="font-bold text-slate-700">Registro privado:</strong> el
              acceso a SIMA se otorga únicamente mediante invitación oficial de la
              Jefatura de Auditoría o Contraloría General.
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-full items-center justify-center bg-slate-50 text-sm text-slate-500">
          Cargando acceso...
        </div>
      }
    >
      <LoginPageContent />
    </Suspense>
  );
}
