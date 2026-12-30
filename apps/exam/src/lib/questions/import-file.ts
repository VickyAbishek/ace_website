import Papa from 'papaparse';

/**
 * Question import, browser side (PLAN §8.4, TEST-PLAN IMP-01, IMP-03, IMP-09): turn a CSV or the first
 * sheet of an XLSX into the rows `import_questions` expects. Headers are matched loosely and the 2025
 * app's names are accepted as aliases. Row rules are checked by the database (one set of rules).
 */

export const MAX_ROWS = 2000;
export const MAX_BYTES = 5 * 1024 * 1024;
const LETTERS = ['a', 'b', 'c', 'd', 'e', 'f'] as const;

export type Cell = string | number | boolean | Date | null | undefined;

export interface ImportRow {
  type: string;
  categories: string[];
  subject: string;
  topic: string | null;
  difficulty: string | number | null;
  tags: string[];
  source: string | null;
  stem: string;
  stem_ta: string | null;
  options: { text: string; text_ta: string | null }[];
  correct: string;
  numeric_min: string | number | null;
  numeric_max: string | number | null;
  explanation: string | null;
  explanation_ta: string | null;
  fixed_order: boolean;
}

export interface ImportDefaults {
  category?: string;
  subject?: string;
  type?: string;
}

export interface ParsedFile {
  rows: ImportRow[];
  /** Spreadsheet row number of each row (header is row 1), for messages that match the file. */
  lineNumbers: number[];
  legacyFormat: boolean;
  tamilRows: number;
  ignoredColumns: string[];
}

export type ParseResult = ({ ok: true } & ParsedFile) | { ok: false; error: string };

/** "Question Text (English)" → "question_text_english"; "Roll No." → "roll_no". */
export function normaliseHeader(h: string): string {
  return h
    .replace(/^﻿/, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

const ALIASES: Record<string, string> = {
  question: 'stem',
  question_text: 'stem',
  question_english: 'stem',
  question_text_english: 'stem',
  stem_en: 'stem',
  question_ta: 'stem_ta',
  question_tamil: 'stem_ta',
  question_text_tamil: 'stem_ta',
  correct_option: 'correct',
  correct_answer: 'correct',
  answer: 'correct',
  answer_key: 'correct',
  explanation_english: 'explanation',
  explanation_en: 'explanation',
  explanation_tamil: 'explanation_ta',
  category: 'categories',
  exam_category: 'categories',
  exam_categories: 'categories',
  subject_name: 'subject',
  topic_name: 'topic',
  question_type: 'type',
  level: 'difficulty',
  fixed_option_order: 'fixed_order',
  min: 'numeric_min',
  max: 'numeric_max',
};
for (const l of LETTERS) {
  ALIASES[`option_${l}_english`] = `option_${l}`;
  ALIASES[`option_${l}_en`] = `option_${l}`;
  ALIASES[`option_${l}_tamil`] = `option_${l}_ta`;
  ALIASES[l] = `option_${l}`;
}
const LEGACY = new Set([
  'question_text_english',
  'question_text_tamil',
  'correct_option',
  'option_a_english',
  'option_a_tamil',
]);

const KNOWN = new Set([
  'type',
  'categories',
  'subject',
  'topic',
  'difficulty',
  'tags',
  'source',
  'stem',
  'stem_ta',
  'correct',
  'numeric_min',
  'numeric_max',
  'explanation',
  'explanation_ta',
  'fixed_order',
  ...LETTERS.flatMap((l) => [`option_${l}`, `option_${l}_ta`]),
]);

/** The canonical column a header means, or null if we don't use it. */
export function canonicalColumn(header: string): string | null {
  const h = normaliseHeader(header);
  const c = ALIASES[h] ?? h;
  return KNOWN.has(c) ? c : null;
}

function text(v: Cell): string {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  return String(v).trim();
}
const orNull = (s: string): string | null => (s ? s : null);
const list = (s: string): string[] =>
  s
    .split(';')
    .map((x) => x.trim())
    .filter(Boolean);
const yes = (s: string) => ['yes', 'y', 'true', '1'].includes(s.toLowerCase());

/** Rows of cells (first row = headers) → import rows. Shared by the CSV and XLSX readers. */
export function rowsFromTable(table: Cell[][], defaults: ImportDefaults = {}): ParseResult {
  const [header, ...body] = table;
  if (!header || header.every((h) => !text(h))) return { ok: false, error: 'The file is empty.' };

  const columns = header.map((h) => canonicalColumn(text(h)));
  const ignoredColumns = header.map(text).filter((h, i) => h && !columns[i]);
  const legacyFormat = header.some((h) => LEGACY.has(normaliseHeader(text(h))));
  if (!columns.includes('stem')) {
    return {
      ok: false,
      error:
        'No question column found. Use the template, or name a column "stem" or "question_text_english".',
    };
  }

  const rows: ImportRow[] = [];
  const lineNumbers: number[] = [];
  let tamilRows = 0;
  body.forEach((cells, i) => {
    if (cells.every((c) => !text(c))) return; // blank lines, including trailing ones
    const get = (col: string): Cell => {
      const at = columns.indexOf(col);
      return at === -1 ? null : cells[at];
    };
    const raw = (col: string) => get(col);
    const t = (col: string) => text(get(col));
    const number = (col: string): string | number | null => {
      const v = raw(col);
      return typeof v === 'number' ? v : orNull(text(v));
    };

    const row: ImportRow = {
      type: t('type') || defaults.type || 'single',
      categories: list(t('categories') || defaults.category || ''),
      subject: t('subject') || defaults.subject || '',
      topic: orNull(t('topic')),
      difficulty: number('difficulty'),
      tags: list(t('tags')),
      source: orNull(t('source')),
      stem: t('stem'),
      stem_ta: orNull(t('stem_ta')),
      // Positional, A to F, so an empty column keeps the letters of the ones after it.
      options: LETTERS.map((l) => ({ text: t(`option_${l}`), text_ta: orNull(t(`option_${l}_ta`)) })),
      correct: t('correct'),
      numeric_min: number('numeric_min'),
      numeric_max: number('numeric_max'),
      explanation: orNull(t('explanation')),
      explanation_ta: orNull(t('explanation_ta')),
      fixed_order: yes(t('fixed_order')),
    };
    // Trailing empty option slots are dropped; inner gaps stay so letters keep their meaning.
    while (
      row.options.length &&
      !row.options[row.options.length - 1]!.text &&
      !row.options[row.options.length - 1]!.text_ta
    ) {
      row.options.pop();
    }
    if (row.stem_ta || row.options.some((o) => o.text_ta) || row.explanation_ta) tamilRows += 1;
    rows.push(row);
    lineNumbers.push(i + 2);
  });

  if (rows.length === 0) return { ok: false, error: 'The file has headers but no questions.' };
  if (rows.length > MAX_ROWS) {
    return {
      ok: false,
      error: `The file has ${rows.length.toLocaleString('en-IN')} questions. Split it into files of ${MAX_ROWS.toLocaleString('en-IN')} or fewer.`,
    };
  }
  return { ok: true, rows, lineNumbers, legacyFormat, tamilRows, ignoredColumns };
}

export function parseCsvText(csv: string, defaults: ImportDefaults = {}): ParseResult {
  const parsed = Papa.parse<string[]>(csv.replace(/^﻿/, ''), { skipEmptyLines: false });
  const fatal = parsed.errors.find((e) => e.type === 'Quotes');
  if (fatal)
    return {
      ok: false,
      error: `Row ${fatal.row !== undefined ? fatal.row + 1 : '?'} has an unclosed quote. Check the file and try again.`,
    };
  return rowsFromTable(parsed.data, defaults);
}

export function fileTooLarge(file: { size: number }): string | null {
  return file.size > MAX_BYTES ? 'That file is larger than 5 MB. Split it into smaller files.' : null;
}

/** Read a picked file (CSV, or the first sheet of an XLSX with computed formula values). Browser only. */
export async function parseImportFile(file: File, defaults: ImportDefaults = {}): Promise<ParseResult> {
  const big = fileTooLarge(file);
  if (big) return { ok: false, error: big };
  const name = file.name.toLowerCase();
  if (name.endsWith('.xlsx')) {
    try {
      const { readSheet } = await import('read-excel-file/browser');
      const data = (await readSheet(file)) as Cell[][];
      return rowsFromTable(data, defaults);
    } catch {
      return {
        ok: false,
        error: 'That Excel file could not be read. Save it again as .xlsx, or export it as CSV (UTF-8).',
      };
    }
  }
  if (name.endsWith('.csv') || file.type === 'text/csv') return parseCsvText(await file.text(), defaults);
  return {
    ok: false,
    error: 'Choose a .csv or .xlsx file. Old .xls files: open them in Excel and save as .xlsx.',
  };
}

/**
 * Template columns, in order (the XLSX and CSV templates share them). Only what a one-answer question needs,
 * with the rarely used columns at the far right. The parser still reads every other column it knows
 * (type, option_e/f, numeric_min/max, source, tags), so older files keep importing.
 */
export const TEMPLATE_HEADERS = [
  'categories',
  'subject',
  'topic',
  'difficulty',
  'question',
  'option_a',
  'option_b',
  'option_c',
  'option_d',
  'correct',
  'explanation',
  'fixed_order',
  'question_ta',
  'option_a_ta',
  'option_b_ta',
  'option_c_ta',
  'option_d_ta',
  'explanation_ta',
] as const;

type TemplateRow = Partial<Record<(typeof TEMPLATE_HEADERS)[number], string>>;

const EXAMPLES: TemplateRow[] = [
  {
    categories: 'TNPSC Group 4',
    subject: 'Maths',
    topic: 'Percentages',
    difficulty: '2',
    question: 'What is 20% of 150?',
    option_a: '20',
    option_b: '30',
    option_c: '35',
    option_d: '45',
    correct: 'B',
    explanation: '$0.2 \\times 150 = 30$',
    question_ta: '150 இல் 20% என்ன?',
    option_a_ta: '20',
    option_b_ta: '30',
    option_c_ta: '35',
    option_d_ta: '45',
  },
  {
    categories: 'TNPSC Group 4;TNPSC Group 2',
    subject: 'Polity',
    topic: 'Fundamental Rights',
    question: 'Which articles of the Constitution deal with Fundamental Rights?',
    option_a: 'Articles 12 to 35',
    option_b: 'Articles 36 to 51',
    option_c: 'Articles 52 to 78',
    option_d: 'None of the above',
    correct: 'A',
    explanation: 'Part III, Articles 12 to 35.',
    // "None of the above" must stay last, so this question keeps its option order.
    fixed_order: 'yes',
  },
];

export const TEMPLATE_ROWS: string[][] = EXAMPLES.map((r) => TEMPLATE_HEADERS.map((h) => r[h] ?? ''));

export function templateCsv(): string {
  return '﻿' + Papa.unparse([TEMPLATE_HEADERS as unknown as string[], ...TEMPLATE_ROWS], { newline: '\r\n' });
}
