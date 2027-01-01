// frontend/src/middleware.ts
// Protección server-side de rutas privadas basada en cookies HttpOnly (`sb_access_token` / `sb_refresh_token`).
// En modo Contract-First contra Stoplight Prism (solo development + NEXT_PUBLIC_USE_MOCK_API=true)
// omite la verificación server-side de cookie para permitir pruebas directas contra :4010.

import { NextResponse, type NextRequest } from 'next/server';

const COOKIE_ACCESS_TOKEN = 'sb_access_token';
const COOKIE_REFRESH_TOKEN = 'sb_refresh_token';

const RUTAS_PUBLICAS_AUTH = [
  '/login',
  '/recuperar-password',
  '/restablecer-password',
  '/invitacion',
];

function esRutaPublicaAuth(pathname: string): boolean {
  return RUTAS_PUBLICAS_AUTH.some(
    (ruta) => pathname === ruta || pathname.startsWith(`${ruta}/`),
  );
}

export function middleware(request: NextRequest) {
  // Bypass controlado exclusivamente para desarrollo Contract-First con Stoplight Prism
  if (
    process.env.NODE_ENV === 'development' &&
    process.env.NEXT_PUBLIC_USE_MOCK_API === 'true'
  ) {
    return NextResponse.next();
  }

  const { pathname, searchParams } = request.nextUrl;
  const tieneCookieSesion = Boolean(
    request.cookies.get(COOKIE_ACCESS_TOKEN)?.value ||
      request.cookies.get(COOKIE_REFRESH_TOKEN)?.value,
  );

  // Si entra a /login teniendo cookie activa (y no viene forzado por ?reason=... o ?reset=...), redirigir a /
  if (
    (pathname === '/login' || pathname.startsWith('/login/')) &&
    tieneCookieSesion &&
    !searchParams.has('reason') &&
    !searchParams.has('reset')
  ) {
    return NextResponse.redirect(new URL('/', request.url));
  }

  // Las rutas públicas de auth se permiten sin cookie
  if (esRutaPublicaAuth(pathname)) {
    return NextResponse.next();
  }

  // Cualquier ruta privada sin cookie de acceso ni de refresco redirige a /login
  if (!tieneCookieSesion) {
    const loginUrl = new URL('/login', request.url);
    if (pathname !== '/' && pathname.startsWith('/') && !pathname.startsWith('//')) {
      loginUrl.searchParams.set('next', pathname);
    }
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
};
