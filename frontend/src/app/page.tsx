'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { resolverRutaInicioUsuario } from '@/modules/perfiles/role-menu';
import { useAuthStore } from '@/store/auth.store';

export default function RootPage() {
  const router = useRouter();
  const usuario = useAuthStore((state) => state.usuario);
  const estadoHidratacion = useAuthStore((state) => state.estadoHidratacion);
  const errorAuth = useAuthStore((state) => state.errorAuth);
  const hidratarSesion = useAuthStore((state) => state.hidratarSesion);

  useEffect(() => {
    if (estadoHidratacion === 'idle') {
      void hidratarSesion();
    }
  }, [estadoHidratacion, hidratarSesion]);

  useEffect(() => {
    if (estadoHidratacion === 'autenticado' && usuario) {
      router.replace(resolverRutaInicioUsuario(usuario));
    } else if (estadoHidratacion === 'no_autenticado') {
      const reason =
        errorAuth?.violationCode === 'CUENTA_INACTIVA'
          ? 'inactive'
          : 'session_expired';
      router.replace(`/login?reason=${reason}`);
    }
  }, [estadoHidratacion, usuario, errorAuth, router]);

  return (
    <div className="flex h-full items-center justify-center bg-slate-50 p-8">
      <div role="status" aria-live="polite" className="flex flex-col items-center gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
        <p className="text-sm font-medium text-slate-500">
          Abriendo tu espacio de trabajo...
        </p>
      </div>
    </div>
  );
}
