/**
 * Friendly text for the coded errors our RPCs raise (PLAN §6.6, TEST-PLAN UI-04).
 * The database sends only a code; what the person reads is decided here.
 */
export const SUPPORT_PHONE = '+91 94888 19301';

const MESSAGES: Record<string, string> = {
  NOT_ACTIVE: 'Your account is not active. Sign in again, or call the ACE office.',
  FORBIDDEN: "You don't have permission to do that.",
  NOT_FOUND: 'That record no longer exists. Refresh the page and try again.',
  INVALID_STATE: 'This changed while you were looking at it. Refresh the page and try again.',
  INVALID_INPUT: 'Some of the details are not valid. Check them and try again.',
  INVALID_ROLE: 'Choose a role.',
  INVALID_STATUS: 'Choose active or disabled.',
  INVALID_REASON: 'Keep the message under 300 characters.',
  INVALID_NAME: 'Enter a name of up to 120 characters.',
  INVALID_PHONE: 'Enter a phone number with 6 to 20 digits.',
  INVALID_LANGUAGE: 'Choose English or Tamil.',
  UNKNOWN_BATCH: 'That batch no longer exists or was archived. Choose another.',
  LAST_ADMIN: 'At least one active admin must remain. Make someone else an admin first.',
  SELF_CHANGE: "You can't change your own role or disable your own account. Ask another admin.",
  DUPLICATE: 'That name is already used. Choose another.',
};

export const GENERIC_ERROR = `Something went wrong. Try again, or call the ACE office on ${SUPPORT_PHONE}.`;

export function messageForCode(code: string | null | undefined): string {
  return (code && MESSAGES[code]) || GENERIC_ERROR;
}

/** Turn a supabase-js error into a code: our RPC codes, plus the Postgres states we expect. */
export function codeOf(error: { code?: string; message?: string } | null | undefined): string | null {
  if (!error) return null;
  if (error.code === '23505') return 'DUPLICATE';
  if (error.code === '42501') return 'FORBIDDEN';
  if (error.code === 'P0001' && error.message && /^[A-Z_]+$/.test(error.message)) return error.message;
  return null;
}

export function messageForError(error: { code?: string; message?: string } | null | undefined): string {
  return messageForCode(codeOf(error));
}
