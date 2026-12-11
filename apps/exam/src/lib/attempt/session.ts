'use client';

/**
 * The attempt's session nonce lives in this tab's sessionStorage: a refresh keeps it (same session, no
 * takeover), while another tab or device has none and must take the attempt over (PLAN §6.7, ATT-19).
 */
const key = (attemptId: string) => `ace-exam:nonce:${attemptId}`;

export function rememberNonce(attemptId: string, nonce: string): void {
  try {
    sessionStorage.setItem(key(attemptId), nonce);
  } catch {
    // Storage blocked: the attempt page will take the session over again, which is safe.
  }
}

export function recallNonce(attemptId: string): string | null {
  try {
    return sessionStorage.getItem(key(attemptId));
  } catch {
    return null;
  }
}

export function forgetNonce(attemptId: string): void {
  try {
    sessionStorage.removeItem(key(attemptId));
  } catch {
    // nothing to clean up
  }
}

/** Where the student was (question and visited ones), so a refresh lands on the same question (ATT-17). */
const posKey = (attemptId: string) => `ace-exam:pos:${attemptId}`;

export function rememberPosition(attemptId: string, current: number, visited: Iterable<string>): void {
  try {
    sessionStorage.setItem(posKey(attemptId), JSON.stringify({ current, visited: [...visited] }));
  } catch {
    // Not critical: a refresh then starts at question 1.
  }
}

export function recallPosition(attemptId: string): { current: number; visited: string[] } | null {
  try {
    const raw = sessionStorage.getItem(posKey(attemptId));
    if (!raw) return null;
    const v: unknown = JSON.parse(raw);
    if (!v || typeof v !== 'object') return null;
    const { current, visited } = v as { current?: unknown; visited?: unknown };
    if (typeof current !== 'number' || !Array.isArray(visited)) return null;
    return { current, visited: visited.filter((x): x is string => typeof x === 'string') };
  } catch {
    return null;
  }
}
