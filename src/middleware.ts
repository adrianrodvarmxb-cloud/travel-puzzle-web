import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { auth } from '@/lib/auth';
import { destinationsMiddleware } from '@/destinations/middleware';
import { toursKindRedirect } from '@/trips/lib/public';
import { localeStep } from '@/i18n/middleware';
import { withEdgeCache } from '@/perf/edge-cache';
import { httpToHttps, wwwToApex } from '@/seo/lib/host-canonico';

export async function middleware(request: NextRequest) {
  // REQ-11526: www → dominio sin www (301), antes que cualquier otra regla.
  // REQ-11734: http → https (301); www ya va directo a https.
  const apex = wwwToApex(request.nextUrl, request.method) ?? httpToHttps(request.nextUrl, request.method, request.headers.get('cf-visitor'));
  if (apex) return NextResponse.redirect(apex, 301);

  // REQ-650…653 (Gate 3): con LOCALE_URLS_ENABLED, /en/... se reescribe a la ruta sin prefijo con el idioma en x-tp-lang.
  // Apagada: `pathname` es la de siempre, `localize` no cambia nada y `finish()` es null (todo como hoy).
  const loc = localeStep(request, process.env as Record<string, string | undefined>);
  if (loc.redirect) return loc.redirect;
  const { pathname } = loc;

  // REQ-172: el transporte no es un tour. /tours?tipo=transporte → 301 a la sección de transporte de /traslados.
  const toTransport = toursKindRedirect(pathname, request.nextUrl.searchParams, process.env.TRANSPORT_ENABLED === 'true');
  if (toTransport) return NextResponse.redirect(new URL(loc.localize(toTransport), request.url), 301);

  // REQ-092 / REQ-102: 301 desde URLs viejas (solo si ya hay slug), 410 de tours retirados y sitemaps por país.
  // Solo con PRIMERA_PIEZA_ENABLED="true"; apagada, el middleware queda igual que hoy.
  // REQ-658: con idioma en la URL, las 301 conservan el prefijo.
  if (process.env.PRIMERA_PIEZA_ENABLED === 'true') {
    const res = await destinationsMiddleware(request, { pathname, localize: loc.localize, headers: loc.headers });
    if (res) return res;
  }

  // REQ-1592/REQ-1595: con cuentas encendidas, las entradas viejas llevan a la entrada nueva (sin contraseña).
  const legacyAccount: Record<string, string> = { '/login': '/mi-cuenta/entrar', '/signup': '/mi-cuenta/entrar', '/bookings': '/mi-cuenta/reservas', '/profile': '/mi-cuenta' };
  if (process.env.NEXT_PUBLIC_ACCOUNTS_ENABLED === 'true' && legacyAccount[pathname]) {
    return NextResponse.redirect(new URL(loc.localize(legacyAccount[pathname]), request.url));
  }

  // Auth routes - allow access without checking session first
  const authRoutes = ['/login', '/signup'];
  if (authRoutes.includes(pathname)) {
    try {
      const session = await auth();
      // Only redirect if session exists and is valid
      if (session?.user) {
        return NextResponse.redirect(new URL('/', request.url));
      }
    } catch (error) {
      // If auth check fails, allow access to auth pages
      console.error('Auth check error in middleware:', error);
    }
    // Allow access to auth pages
    return withEdgeCache(request, pathname, loc.finish() ?? NextResponse.next());
  }

  // Try to get session for protected routes
  let session = null;
  try {
    session = await auth();
  } catch (error) {
    // If auth check fails, treat as no session
    console.error('Auth check error in middleware:', error);
  }

  // Public routes that don't require auth
  const publicRoutes = ['/', '/tours', '/how-it-works'];
  const isPublicRoute = publicRoutes.some(route => pathname.startsWith(route));

  // Protected client routes
  const clientProtectedRoutes = ['/bookings', '/profile'];
  const isClientProtected = clientProtectedRoutes.some(route => pathname.startsWith(route));
  
  if (isClientProtected && !session) {
    const callbackUrl = encodeURIComponent(pathname);
    return NextResponse.redirect(new URL(`/login?callbackUrl=${callbackUrl}`, request.url));
  }

  // Admin-only routes
  const adminRoutes = ['/dashboard', '/admin/viajes', '/admin/solicitudes', '/admin/resenas']; // REQ-11021
  const isAdminRoute = adminRoutes.some(route => pathname.startsWith(route));
  
  if (isAdminRoute) {
    if (!session?.user) {
      // El gestor tiene su propia entrada (las cuentas de clientes siguen apagadas).
      const login = pathname.startsWith('/admin/') ? `/admin/entrar?callbackUrl=${encodeURIComponent(pathname)}` : '/login';
      return NextResponse.redirect(new URL(login, request.url));
    }
    if (session.user.role !== 'ADMIN') {
      return NextResponse.redirect(new URL('/', request.url));
    }
  }

  // REQ-3318 (gates B y C): visitas públicas sin sesión se pueden guardar 5 min en el borde de Cloudflare.
  return withEdgeCache(request, pathname, loc.finish() ?? NextResponse.next());
}

export const config = {
  matcher: [
    // Match all routes except static files and api routes
    '/((?!api|_next/static|_next/image|favicon.ico).*)',
  ],
};

