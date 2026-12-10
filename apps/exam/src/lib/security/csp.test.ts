import { describe, expect, it } from 'vitest';
import { buildCsp, createNonce } from './csp';

const SUPABASE = 'https://abcd.supabase.co';

function directives(csp: string): Map<string, string> {
  return new Map(
    csp
      .split(';')
      .map((d) => d.trim())
      .filter(Boolean)
      .map((d) => {
        const [name, ...rest] = d.split(/\s+/);
        return [name ?? '', rest.join(' ')] as const;
      }),
  );
}

describe('buildCsp', () => {
  const csp = directives(buildCsp({ nonce: 'abc123', supabaseUrl: SUPABASE, isDev: false }));

  it('allows only our own origin by default', () => {
    expect(csp.get('default-src')).toBe("'self'");
  });

  it('runs scripts only with this request nonce', () => {
    expect(csp.get('script-src')).toBe("'self' 'nonce-abc123' 'strict-dynamic'");
  });

  it('never allows eval in production', () => {
    expect(csp.get('script-src')).not.toContain('unsafe-eval');
  });

  it('allows eval in development only, for React error overlays', () => {
    const dev = directives(buildCsp({ nonce: 'n', supabaseUrl: SUPABASE, isDev: true }));
    expect(dev.get('script-src')).toContain("'unsafe-eval'");
  });

  it('connects only to ourselves and the Supabase project, including its realtime socket', () => {
    expect(csp.get('connect-src')).toBe(`'self' ${SUPABASE} wss://abcd.supabase.co`);
  });

  it('loads images from ourselves, blobs, data URLs and Supabase storage', () => {
    expect(csp.get('img-src')).toBe(`'self' blob: data: ${SUPABASE}`);
  });

  it('allows inline styles (KaTeX needs them) but fonts only from ourselves', () => {
    expect(csp.get('style-src')).toBe("'self' 'unsafe-inline'");
    expect(csp.get('font-src')).toBe("'self'");
  });

  it('cannot be framed and blocks plugins, base hijacking and foreign form posts', () => {
    expect(csp.get('frame-ancestors')).toBe("'none'");
    expect(csp.get('object-src')).toBe("'none'");
    expect(csp.get('base-uri')).toBe("'self'");
    expect(csp.get('form-action')).toBe("'self'");
  });

  it('works with a local Supabase on plain http (ws, not wss)', () => {
    const local = directives(buildCsp({ nonce: 'n', supabaseUrl: 'http://127.0.0.1:54321', isDev: true }));
    expect(local.get('connect-src')).toBe("'self' http://127.0.0.1:54321 ws://127.0.0.1:54321");
  });

  it('upgrades insecure requests on real deployments only', () => {
    expect(buildCsp({ nonce: 'n', supabaseUrl: SUPABASE, isDev: false })).toContain(
      'upgrade-insecure-requests',
    );
    expect(buildCsp({ nonce: 'n', supabaseUrl: 'http://127.0.0.1:54321', isDev: false })).not.toContain(
      'upgrade-insecure-requests',
    );
  });

  it('rejects a nonce that could break out of the header', () => {
    expect(() => buildCsp({ nonce: "x'; script-src *", supabaseUrl: SUPABASE, isDev: false })).toThrow();
  });

  it('rejects a Supabase URL with a path, so only an origin is ever trusted', () => {
    expect(() => buildCsp({ nonce: 'n', supabaseUrl: `${SUPABASE}/evil`, isDev: false })).toThrow();
  });
});

describe('createNonce', () => {
  it('is base64 and different every time', () => {
    const a = createNonce();
    const b = createNonce();
    expect(a).toMatch(/^[A-Za-z0-9+/]+=*$/);
    expect(a.length).toBeGreaterThanOrEqual(22);
    expect(a).not.toBe(b);
  });
});
