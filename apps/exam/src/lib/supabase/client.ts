'use client';

import { createBrowserClient } from '@supabase/ssr';
import { readPublicEnv } from '@/lib/env';

/** Supabase client for Client Components (exam screen, live lists). Acts as the signed-in user. */
export function createClient() {
  const env = readPublicEnv();
  return createBrowserClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
}
