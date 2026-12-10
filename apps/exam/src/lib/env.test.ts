import { afterEach, describe, expect, it, vi } from 'vitest';
import { readPublicEnv } from './env';

describe('readPublicEnv', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('returns the Supabase settings when both are present', () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://127.0.0.1:54321');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_0123456789abcdef');
    expect(readPublicEnv().NEXT_PUBLIC_SUPABASE_URL).toBe('http://127.0.0.1:54321');
  });

  it('names the missing setting and says how to fix it', () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://127.0.0.1:54321');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', '');
    expect(() => readPublicEnv()).toThrow(/NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.*\.env\.example/);
  });
});
