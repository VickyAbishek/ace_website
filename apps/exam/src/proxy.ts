import { NextResponse, type NextRequest } from 'next/server';
import { isProtectedPath, loginRedirectPath } from '@/lib/auth/routes';
import { readPublicEnv } from '@/lib/env';
import { buildCsp, createNonce } from '@/lib/security/csp';
import { refreshSession } from '@/lib/supabase/proxy';

/**
 * Runs before every page: sets a per-request CSP nonce, refreshes the Supabase session and
 * sends signed-out people to /login. Routing here is UX only; the database enforces access.
 */
export async function proxy(request: NextRequest) {
  const env = readPublicEnv();
  const nonce = createNonce();
  const csp = buildCsp({
    nonce,
    supabaseUrl: env.NEXT_PUBLIC_SUPABASE_URL,
    isDev: process.env.NODE_ENV === 'development',
  });

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', csp);

  const { response, signedIn } = await refreshSession(
    request,
    () => NextResponse.next({ request: { headers: requestHeaders } }),
    env,
  );

  const { pathname, search } = request.nextUrl;
  const result =
    !signedIn && isProtectedPath(pathname)
      ? redirectKeepingCookies(new URL(loginRedirectPath(pathname, search), request.url), response)
      : response;

  result.headers.set('Content-Security-Policy', csp);
  return result;
}

function redirectKeepingCookies(url: URL, from: NextResponse): NextResponse {
  const redirect = NextResponse.redirect(url);
  from.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  return redirect;
}

export const config = {
  matcher: [
    {
      source: '/((?!_next/static|_next/image|favicon.ico|brand/|.*\\.(?:png|svg|ico|woff2?)$).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
