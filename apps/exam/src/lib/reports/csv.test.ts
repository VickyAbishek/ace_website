import { describe, expect, it } from 'vitest';
import { BOM, csvCell, csvFilename, toCsv } from './csv';

describe('csvCell (RPT-05)', () => {
  it('leaves plain text and numbers alone', () => {
    expect(csvCell('Selvi')).toBe('Selvi');
    expect(csvCell(2.75)).toBe('2.75');
    expect(csvCell(-0.25)).toBe('-0.25');
  });

  it('quotes commas, quotes and newlines, doubling inner quotes', () => {
    expect(csvCell('Kumar, R')).toBe('"Kumar, R"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('line 1\nline 2')).toBe('"line 1\nline 2"');
    expect(csvCell('cr\rhere')).toBe('"cr\rhere"');
  });

  it('keeps Tamil text as it is', () => {
    expect(csvCell('செல்வி')).toBe('செல்வி');
  });

  it('writes empty cells for null and undefined', () => {
    expect(csvCell(null)).toBe('');
    expect(csvCell(undefined)).toBe('');
  });

  it('defuses spreadsheet formulas in text cells', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell('+91 94888')).toBe("'+91 94888");
    expect(csvCell('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(csvCell('-cmd')).toBe("'-cmd");
  });
});

describe('toCsv (RPT-05)', () => {
  it('starts with a UTF-8 BOM so Excel reads Tamil, and joins rows with CRLF', () => {
    const csv = toCsv(
      ['Name', 'Score'],
      [
        ['செல்வி', 2.75],
        ['Kumar, R', -1],
      ],
    );
    expect(csv.startsWith(BOM)).toBe(true);
    expect(csv.slice(BOM.length)).toBe('Name,Score\r\nசெல்வி,2.75\r\n"Kumar, R",-1\r\n');
  });

  it('writes only the header for no rows', () => {
    expect(toCsv(['A'], [])).toBe(`${BOM}A\r\n`);
  });
});

describe('csvFilename', () => {
  it('slugs the title and falls back for non-Latin titles', () => {
    expect(csvFilename('T-RELEASED Unit test 1', 'students')).toBe('t-released-unit-test-1-students.csv');
    expect(csvFilename('தமிழ் தேர்வு', 'students')).toBe('report-students.csv');
  });
});
