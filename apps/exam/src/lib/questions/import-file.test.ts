import { describe, expect, it } from 'vitest';
import {
  canonicalColumn,
  fileTooLarge,
  MAX_ROWS,
  parseCsvText,
  rowsFromTable,
  templateCsv,
} from './import-file';

const HEAD = 'type,subject,stem,option_a,option_b,option_c,correct';

describe('parseCsvText (IMP-01)', () => {
  it('handles a BOM, CRLF, quoted commas and newlines, and blank trailing rows', () => {
    const csv = `﻿${HEAD}\r\nsingle,Maths,"Pick one, please","line1\nline2",b,c,A\r\n\r\n,,,,,,\r\n`;
    const r = parseCsvText(csv);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.rows).toHaveLength(1);
    expect(r.rows[0]!.stem).toBe('Pick one, please');
    expect(r.rows[0]!.options[0]!.text).toBe('line1\nline2');
    expect(r.lineNumbers).toEqual([2]);
  });

  it('keeps option letters when a middle column is empty, and drops trailing empty slots', () => {
    const r = parseCsvText(`${HEAD}\nsingle,Maths,Q,one,,three,C`);
    expect(r.ok && r.rows[0]!.options.map((o) => o.text)).toEqual(['one', '', 'three']);
  });

  it('refuses a file without a question column', () => {
    const r = parseCsvText('name,email\nA,a@b.c');
    expect(r).toEqual({ ok: false, error: expect.stringContaining('No question column') });
  });

  it('reports an unclosed quote', () => {
    expect(parseCsvText(`${HEAD}\nsingle,Maths,"broken,a,b,c,A`).ok).toBe(false);
  });
});

describe('legacy headers and file defaults (IMP-09)', () => {
  it('maps the 2025 app headers', () => {
    const csv = [
      'question_text_english,question_text_tamil,option_a_english,option_a_tamil,option_b_english,option_b_tamil,correct_option,subject_name',
      'Capital of India?,இந்தியாவின் தலைநகர்?,Delhi,டெல்லி,Mumbai,மும்பை,A,General Tamil',
    ].join('\n');
    const r = parseCsvText(csv);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.legacyFormat).toBe(true);
    expect(r.tamilRows).toBe(1);
    expect(r.rows[0]).toMatchObject({
      stem: 'Capital of India?',
      stem_ta: 'இந்தியாவின் தலைநகர்?',
      correct: 'A',
      subject: 'General Tamil',
      options: [
        { text: 'Delhi', text_ta: 'டெல்லி' },
        { text: 'Mumbai', text_ta: 'மும்பை' },
      ],
    });
  });

  it('fills blank cells from the file defaults; row values win', () => {
    const r = parseCsvText(
      'stem,a,b,correct,subject,categories\nQ1,x,y,A,,\nQ2,x,y,B,Maths,SSC CGL;Banking',
      {
        subject: 'General Tamil',
        category: 'TNPSC Group 4',
        type: 'single',
      },
    );
    expect(r.ok && r.rows.map((x) => [x.subject, x.categories, x.type])).toEqual([
      ['General Tamil', ['TNPSC Group 4'], 'single'],
      ['Maths', ['SSC CGL', 'Banking'], 'single'],
    ]);
  });

  it('matches headers loosely and ignores unknown ones', () => {
    expect(canonicalColumn(' Option A (Tamil) ')).toBe('option_a_ta');
    expect(canonicalColumn('Correct Option')).toBe('correct');
    const r = parseCsvText('stem,notes,a,b,correct\nQ,hello,x,y,A');
    expect(r.ok && r.ignoredColumns).toEqual(['notes']);
  });
});

describe('XLSX cells (IMP-01)', () => {
  it('uses computed values: numbers stay numbers and dates become text', () => {
    const r = rowsFromTable([
      ['type', 'stem', 'numeric_min', 'numeric_max', 'subject'],
      ['numeric', new Date(Date.UTC(2024, 0, 26)), 2.5, 3, 'Maths'],
    ]);
    expect(r.ok && r.rows[0]).toMatchObject({ stem: '2024-01-26', numeric_min: 2.5, numeric_max: 3 });
  });
});

describe('limits (IMP-03)', () => {
  it('refuses more than 2,000 rows before any upload', () => {
    const table = [['stem'], ...Array.from({ length: MAX_ROWS + 1 }, (_, i) => [`Q${i}`])];
    expect(rowsFromTable(table)).toEqual({ ok: false, error: expect.stringContaining('2,001 questions') });
  });

  it('refuses files over 5 MB', () => {
    expect(fileTooLarge({ size: 5 * 1024 * 1024 + 1 })).toMatch(/5 MB/);
    expect(fileTooLarge({ size: 1000 })).toBeNull();
  });
});

describe('template', () => {
  it('round-trips through the parser', () => {
    const r = parseCsvText(templateCsv());
    if (!r.ok) throw new Error(r.error);
    expect(r.ignoredColumns).toEqual([]);
    // No type column: every row is a one-correct-answer question.
    expect(r.rows.map((x) => x.type)).toEqual(['single', 'single']);
    expect(r.rows[0]!.stem).toBe('What is 20% of 150?');
    expect(r.rows[0]!.stem_ta).toBe('150 இல் 20% என்ன?');
    expect(r.rows[0]!.options).toHaveLength(4);
    expect(r.rows[1]!.categories).toEqual(['TNPSC Group 4', 'TNPSC Group 2']);
    expect(r.rows[1]!.fixed_order).toBe(true);
    expect(r.rows[1]!.tags).toEqual([]);
  });
});
