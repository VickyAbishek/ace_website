/**
 * Content Security Policy for the exam app (PLAN §6.11).
 * Built per request by src/proxy.ts with a fresh nonce; Next.js reads the nonce from the
 * header and attaches it to its own scripts. Every page is rendered per request (root layout).
 */

const NONCE_PATTERN = /^[A-Za-z0-9+/=_-]+$/;

export interface CspOptions {
  nonce: string;
  /** The Supabase project origin, e.g. https://abcd.supabase.co or http://127.0.0.1:54321 */
  supabaseUrl: string;
  isDev: boolean;
}

export function createNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes));
}

function originOf(supabaseUrl: string): URL {
  const url = new URL(supabaseUrl);
  if (url.pathname !== '/' || url.search || url.hash) {
    throw new Error('Supabase URL must be a bare origin (no path, query or hash)');
  }
  return url;
}

export function buildCsp({ nonce, supabaseUrl, isDev }: CspOptions): string {
  if (!NONCE_PATTERN.test(nonce)) throw new Error('Invalid CSP nonce');

  const supabase = originOf(supabaseUrl);
  const http = supabase.origin;
  const socket = `${supabase.protocol === 'https:' ? 'wss:' : 'ws:'}//${supabase.host}`;

  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    'script-src': ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...(isDev ? ["'unsafe-eval'"] : [])],
    // KaTeX sets inline styles on maths; styles cannot run code.
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'blob:', 'data:', http],
    'font-src': ["'self'"],
    'connect-src': ["'self'", http, socket],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'none'"],
  };

  const policy = Object.entries(directives).map(([name, values]) => `${name} ${values.join(' ')}`);
  // Only on real deployments: a local http Supabase must not be upgraded to https.
  if (!isDev && supabase.protocol === 'https:') policy.push('upgrade-insecure-requests');
  return policy.join('; ');
}
