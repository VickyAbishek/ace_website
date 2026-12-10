import { NextRequest, NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { refreshSession } from './proxy';

type CookieMethods = {
  getAll: () => { name: string; value: string }[];
  setAll: (
    cookies: { name: string; value: string; options: Record<string, unknown> }[],
    headers?: Record<string, string>,
  ) => void;
};

const state = vi.hoisted(() => ({
  claims: null as null | { sub?: string },
  error: null as null | Error,
  refresh: null as null | { name: string; value: string }[],
  cookieMethods: null as null | CookieMethods,
}));

vi.mock('@supabase/ssr', () => ({
  createServerClient: (_url: string, _key: string, opts: { cookies: CookieMethods }) => {
    state.cookieMethods = opts.cookies;
    return {
      auth: {
        getClaims: async () => {
          if (state.refresh) {
            opts.cookies.setAll(
              state.refresh.map((c) => ({ ...c, options: { httpOnly: true } })),
              { 'Cache-Control': 'private, no-store' },
            );
          }
          return { data: state.claims ? { claims: state.claims } : null, error: state.error };
        },
      },
    };
  },
}));

const env = {
  NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321',
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_0123456789abcdef',
};

function run(cookie?: string) {
  const request = new NextRequest('http://127.0.0.1:3000/s', {
    headers: cookie ? { cookie } : undefined,
  });
  return { request, result: refreshSession(request, () => NextResponse.next(), env) };
}

describe('refreshSession', () => {
  beforeEach(() => {
    state.claims = null;
    state.error = null;
    state.refresh = null;
  });

  it('reports signed out when there is no verified user', async () => {
    const { signedIn } = await run().result;
    expect(signedIn).toBe(false);
  });

  it('reports signed in when the token verifies to a user id', async () => {
    state.claims = { sub: '00000000-0000-0000-0000-000000000001' };
    const { signedIn } = await run('sb-auth=abc').result;
    expect(signedIn).toBe(true);
  });

  it('treats a verification error as signed out, even if claims came back', async () => {
    state.claims = { sub: 'someone' };
    state.error = new Error('invalid JWT');
    const { signedIn } = await run('sb-auth=forged').result;
    expect(signedIn).toBe(false);
  });

  it('reads the cookies the browser sent', async () => {
    await run('sb-auth=abc').result;
    expect(state.cookieMethods?.getAll()).toEqual([{ name: 'sb-auth', value: 'abc' }]);
  });

  it('writes refreshed cookies to the response and marks it uncacheable', async () => {
    state.claims = { sub: 'u1' };
    state.refresh = [{ name: 'sb-auth', value: 'new-token' }];
    const { request, result } = run('sb-auth=old-token');
    const { response } = await result;

    expect(response.cookies.get('sb-auth')?.value).toBe('new-token');
    expect(response.cookies.get('sb-auth')?.httpOnly).toBe(true);
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    // The page rendering this request sees the new token too.
    expect(request.cookies.get('sb-auth')?.value).toBe('new-token');
  });

  it('never sets a cookie domain, so the session stays on exam. only (D15)', async () => {
    state.refresh = [{ name: 'sb-auth', value: 't' }];
    const { response } = await run().result;
    expect(response.headers.get('set-cookie')).not.toMatch(/domain=/i);
  });
});
