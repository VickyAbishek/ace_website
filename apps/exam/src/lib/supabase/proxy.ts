import { createServerClient } from '@supabase/ssr';
import type { NextRequest, NextResponse } from 'next/server';
import type { PublicEnv } from '@/lib/env';

/**
 * Refreshes the session cookie on every request and reports whether someone is signed in.
 * Auth cookies are host-only (no `domain` option), so they never reach www (DECISIONS D15).
 */
export async function refreshSession(
  request: NextRequest,
  makeResponse: () => NextResponse,
  env: PublicEnv,
): Promise<{ response: NextResponse; signedIn: boolean }> {
  let response = makeResponse();

  const supabase = createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (toSet, headers) => {
          toSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = makeResponse();
          toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
          // A response that sets auth cookies must never be cached for someone else.
          Object.entries(headers ?? {}).forEach(([key, value]) => response.headers.set(key, value));
        },
      },
    },
  );

  // getClaims() verifies the token; do not trust getSession() on the server.
  const { data, error } = await supabase.auth.getClaims();
  return { response, signedIn: !error && Boolean(data?.claims?.sub) };
}
