import { z } from 'zod';

/**
 * Public settings, safe in the browser by design (PLAN §11). The secret key is never used by this app.
 * NEXT_PUBLIC_* values must be read with literal property names so Next.js can inline them.
 */
const PublicEnv = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(20),
});

export type PublicEnv = z.infer<typeof PublicEnv>;

export function readPublicEnv(): PublicEnv {
  const parsed = PublicEnv.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
  if (!parsed.success) {
    const missing = parsed.error.issues.map((i) => i.path.join('.')).join(', ');
    throw new Error(`Missing or invalid Supabase settings: ${missing}. Copy .env.example to .env.local.`);
  }
  return parsed.data;
}
