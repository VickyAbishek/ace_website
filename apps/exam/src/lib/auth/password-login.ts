import 'server-only';

/**
 * Password sign-in exists only for local and CI runs (seeded E2E users, TEST-PLAN §1).
 * Off unless EXAM_PASSWORD_LOGIN=on, and never on a Vercel production deploy. Production Supabase also
 * has the email provider switched off (PLAN §11), so this is a second lock, not the only one.
 */
export function passwordLoginEnabled(): boolean {
  return process.env.EXAM_PASSWORD_LOGIN === 'on' && process.env.VERCEL_ENV !== 'production';
}
