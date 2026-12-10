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
