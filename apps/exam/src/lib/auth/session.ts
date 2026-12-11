import 'server-only';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';
import { type Area, type Role, canEnter, homePathFor } from './routes';

export type Me = {
  personId: string | null;
  status: 'active' | 'pending' | 'disabled' | 'unknown';
  role: Role | null;
  fullName: string | null;
  statusReason: string | null;
  email: string | null;
};

/**
 * The signed-in person, read once per request (React cache). null when signed out.
 * Uses the my_status RPC, which works for every status, so pending and disabled pages can render.
 */
export const getMe = cache(async (): Promise<Me | null> => {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return null;

  const { data, error } = await supabase.rpc('my_status');
  if (error || !data || typeof data !== 'object' || Array.isArray(data)) return null;
  const row = data as Record<string, unknown>;
  return {
    personId: typeof row.person_id === 'string' ? row.person_id : null,
    status: (['active', 'pending', 'disabled'].includes(String(row.status))
      ? row.status
      : 'unknown') as Me['status'],
    role: (['admin', 'teacher', 'student'].includes(String(row.role)) ? row.role : null) as Role | null,
    fullName: typeof row.full_name === 'string' ? row.full_name : null,
    statusReason: typeof row.status_reason === 'string' ? row.status_reason : null,
    email: typeof claims.claims.email === 'string' ? claims.claims.email : null,
  };
});

/**
 * Gate for a role area's layout and pages (UX only; RLS is the real check).
 * Signed out → /login; pending or disabled → their page; wrong role → their own home (AUTH-08).
 */
export async function requireArea(area: Area): Promise<Me & { role: Role; personId: string }> {
  const me = await getMe();
  if (!me) redirect('/login');
  if (me.status !== 'active' || !me.role || !me.personId) redirect(homePathFor(me));
  if (!canEnter(me.role, area)) redirect(homePathFor(me));
  return { ...me, role: me.role, personId: me.personId };
}

/** For Server Actions: the same check, but it returns instead of redirecting (SEC-13). */
export async function actorFor(area: Area): Promise<(Me & { role: Role; personId: string }) | null> {
  const me = await getMe();
  if (!me || me.status !== 'active' || !me.role || !me.personId || !canEnter(me.role, area)) return null;
  return { ...me, role: me.role, personId: me.personId };
}
