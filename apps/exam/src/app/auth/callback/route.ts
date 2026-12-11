import { NextResponse, type NextRequest } from 'next/server';
import { safeNextPath } from '@/lib/auth/routes';
import { createClient } from '@/lib/supabase/server';

/**
 * Google returns here with a one-time code (PKCE). Exchange it for a session cookie, then go to `next`
 * (same-origin paths only) or to `/`, which routes by role. The link trigger has already run in Postgres.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get('code');
  const next = safeNextPath(searchParams.get('next')) ?? '/';

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const response = NextResponse.redirect(new URL(next, origin));
      response.headers.set('Cache-Control', 'private, no-store');
      return response;
    }
  }
  return NextResponse.redirect(new URL('/login?error=callback', origin));
}
