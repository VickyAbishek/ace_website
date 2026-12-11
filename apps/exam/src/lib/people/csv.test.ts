import { describe, expect, it } from 'vitest';
import { MAX_ROWS, parsePeopleCsv } from './csv';

describe('parsePeopleCsv', () => {
  it('reads the template columns, splitting batches on ; or |', () => {
    const result = parsePeopleCsv(
      'email,full_name,roll_no,phone,role,batches\n' +
        'a@example.com,Arun K,R1,98765 43210,Teacher,B1;B2\n' +
        'b@example.com,"Bala, S",,,,B1 | B3\n',
    );
    expect(result).toEqual({
      ok: true,
      rows: [
        {
          email: 'a@example.com',
          full_name: 'Arun K',
          roll_no: 'R1',
          phone: '98765 43210',
          role: 'teacher',
          batches: ['B1', 'B2'],
        },
        { email: 'b@example.com', full_name: 'Bala, S', batches: ['B1', 'B3'] },
      ],
    });
  });

  it('accepts common header spellings, a BOM and blank lines', () => {
    const result = parsePeopleCsv(
      '﻿Email Address,Name,Roll No.,Mobile,Batch\n\nc@example.com,Chitra,R9,9000000000,B2\n\n',
    );
    expect(result).toEqual({
      ok: true,
      rows: [
        { email: 'c@example.com', full_name: 'Chitra', roll_no: 'R9', phone: '9000000000', batches: ['B2'] },
      ],
    });
  });

  it('needs email and name columns', () => {
    const result = parsePeopleCsv('email,phone\na@example.com,9000000000\n');
    expect(result).toEqual({ ok: false, error: expect.stringContaining('full_name') });
  });

  it('rejects an empty file and oversized files', () => {
    expect(parsePeopleCsv('email,full_name\n').ok).toBe(false);
    const big =
      'email,full_name\n' +
      Array.from({ length: MAX_ROWS + 1 }, (_, i) => `p${i}@example.com,P ${i}`).join('\n');
    expect(parsePeopleCsv(big)).toEqual({ ok: false, error: expect.stringContaining(String(MAX_ROWS)) });
  });

  it('rejects absurdly long values with the row number', () => {
    const result = parsePeopleCsv(`email,full_name\na@example.com,${'x'.repeat(500)}\n`);
    expect(result).toEqual({ ok: false, error: expect.stringContaining('row 1') });
  });

  it('keeps hostile text literally (the server stores it as text; React renders it inert)', () => {
    const result = parsePeopleCsv(
      'email,full_name\nx@example.com,"<script>alert(1)</script>\'; drop table people;--"\n',
    );
    expect(result.ok && result.rows[0]?.full_name).toBe("<script>alert(1)</script>'; drop table people;--");
  });
});
