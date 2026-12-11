import Papa from 'papaparse';
import { z } from 'zod';

/**
 * CSV for bulk "Add people" (PLAN §8.2): email, full_name, roll_no, phone, role, batches.
 * Parsing and shape checks happen here; the real validation (duplicates, unknown batches, roll numbers
 * already taken) is done by the admin_upsert_people RPC, which reports per-row errors.
 */
export const MAX_ROWS = 2000;

export const peopleRowSchema = z.object({
  email: z.string().trim().max(254),
  full_name: z.string().trim().max(200),
  roll_no: z.string().trim().max(60).optional(),
  phone: z.string().trim().max(40).optional(),
  role: z.string().trim().max(20).optional(),
  batches: z.array(z.string().trim().max(120)).max(20).optional(),
});
export type PeopleRow = z.infer<typeof peopleRowSchema>;
export const peopleRowsSchema = z.array(peopleRowSchema).min(1).max(MAX_ROWS);

const HEADER_ALIASES: Record<string, keyof PeopleRow> = {
  email: 'email',
  email_address: 'email',
  gmail: 'email',
  full_name: 'full_name',
  name: 'full_name',
  student_name: 'full_name',
  roll_no: 'roll_no',
  roll_number: 'roll_no',
  roll: 'roll_no',
  phone: 'phone',
  mobile: 'phone',
  phone_number: 'phone',
  role: 'role',
  batches: 'batches',
  batch: 'batches',
};

export const CSV_TEMPLATE =
  'email,full_name,roll_no,phone,role,batches\n' +
  'priya.r@gmail.com,Priya R,TN4-001,9876543210,student,B1 TNPSC Group 4 Morning\n';

export type ParseResult = { ok: true; rows: PeopleRow[] } | { ok: false; error: string };

function normaliseHeader(header: string): string {
  return header
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/[\s.-]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export function parsePeopleCsv(text: string): ParseResult {
  const parsed = Papa.parse<Record<string, string>>(text.trim(), {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => HEADER_ALIASES[normaliseHeader(h)] ?? normaliseHeader(h),
  });

  const fields = parsed.meta.fields ?? [];
  const missing = (['email', 'full_name'] as const).filter((f) => !fields.includes(f));
  if (missing.length > 0) {
    return { ok: false, error: `The first line must name the columns. Missing: ${missing.join(', ')}.` };
  }
  if (parsed.data.length === 0) return { ok: false, error: 'The file has a header but no people.' };
  if (parsed.data.length > MAX_ROWS) {
    return { ok: false, error: `Up to ${MAX_ROWS} people per file. Split the file and upload each part.` };
  }

  const rows = parsed.data.map((r): PeopleRow => {
    const batches = (r.batches ?? '')
      .split(/[;|]/)
      .map((b) => b.trim())
      .filter(Boolean);
    return {
      email: (r.email ?? '').trim(),
      full_name: (r.full_name ?? '').trim(),
      ...(r.roll_no?.trim() ? { roll_no: r.roll_no.trim() } : {}),
      ...(r.phone?.trim() ? { phone: r.phone.trim() } : {}),
      ...(r.role?.trim() ? { role: r.role.trim().toLowerCase() } : {}),
      ...(batches.length > 0 ? { batches } : {}),
    };
  });

  const checked = peopleRowsSchema.safeParse(rows);
  if (!checked.success) {
    const issue = checked.error.issues[0];
    const rowNo = typeof issue?.path[0] === 'number' ? ` (row ${issue.path[0] + 1})` : '';
    return { ok: false, error: `A value is too long${rowNo}. Check the file and try again.` };
  }
  return { ok: true, rows: checked.data };
}
