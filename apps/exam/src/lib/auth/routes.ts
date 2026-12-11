/**
 * Route rules used by src/proxy.ts. This is UX only: it sends signed-out people to /login.
 * Who may see what is enforced by Postgres RLS and RPCs, never here (PLAN §6).
 */

/** Role areas: student, teacher, admin. Everything under them needs a session. */
const PROTECTED_PREFIXES = ['/s', '/t', '/a'] as const;

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export function loginRedirectPath(pathname: string, search: string): string {
  return `/login?next=${encodeURIComponent(pathname + search)}`;
}

export type Role = 'admin' | 'teacher' | 'student';
export type Area = 'student' | 'staff' | 'admin';
export type Who = { status: string; role: Role | null };

/** Where a person belongs right now (PLAN §8.1): their role's home, or the pending/disabled page. */
export function homePathFor(who: Who): string {
  if (who.status === 'disabled') return '/disabled';
  if (who.status !== 'active' || !who.role) return '/pending';
  return { student: '/s', teacher: '/t', admin: '/a' }[who.role];
}

/** Admins also see the staff area (PLAN §8.1). Students only ever see their own. */
export function canEnter(role: Role, area: Area): boolean {
  if (area === 'student') return role === 'student';
  if (area === 'staff') return role === 'teacher' || role === 'admin';
  return role === 'admin';
}

/** The `next` target after sign-in: only a same-origin app path, never an open redirect. */
export function safeNextPath(next: string | null | undefined): string | null {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return null;
  if (next === '/login' || next.startsWith('/login?') || next.startsWith('/auth/')) return null;
  return next;
}
