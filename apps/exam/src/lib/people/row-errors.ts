/** Plain-English text for the per-row codes admin_upsert_people returns (ADM-05). */
const ROW_ERRORS: Record<string, string> = {
  ROW_INVALID: 'This row could not be read.',
  EMAIL_INVALID: 'Email is missing or not valid.',
  EMAIL_DUPLICATE_IN_FILE: 'This email appears more than once in the file.',
  NAME_INVALID: 'Name is missing or longer than 120 characters.',
  ROLE_INVALID: 'Role must be student or teacher. Make admins from the People page.',
  PHONE_INVALID: 'Phone must have 6 to 20 digits.',
  ROLL_NO_INVALID: 'Roll number is longer than 40 characters.',
  ROLL_NO_DUPLICATE_IN_FILE: 'This roll number appears more than once in the file.',
  ROLL_NO_TAKEN: 'This roll number already belongs to someone else.',
};

export function describeRowError(code: string): string {
  if (code.startsWith('BATCH_UNKNOWN:')) {
    const names = code.slice('BATCH_UNKNOWN:'.length).split(';').filter(Boolean);
    return `No open batch named ${names.map((n) => `"${n}"`).join(', ')}.`;
  }
  return ROW_ERRORS[code] ?? 'This row has a problem.';
}

export type UpsertReport = {
  committed: boolean;
  dry_run: boolean;
  summary: { create: number; update: number; unchanged: number; total: number; errors: number };
  rows: {
    row: number;
    email: string | null;
    action: 'create' | 'update' | 'unchanged' | 'error';
    errors: string[];
  }[];
};

export function isUpsertReport(value: unknown): value is UpsertReport {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.committed === 'boolean' &&
    Array.isArray(v.rows) &&
    typeof v.summary === 'object' &&
    v.summary !== null
  );
}
