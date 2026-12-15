/**
 * CSV for report exports (PLAN §8.7, TEST-PLAN RPT-05). RFC 4180 quoting, CRLF rows, and a UTF-8 byte-order mark
 * so Excel opens Tamil names correctly.
 */
export const BOM = '﻿';

export type CsvValue = string | number | boolean | null | undefined;

/** Text starting with these is run as a formula by Excel and Sheets ("CSV injection"); numbers are left alone. */
const FORMULA_START = /^[=+\-@\t\r]/;

export function csvCell(value: CsvValue): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  const text = FORMULA_START.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(header: readonly string[], rows: readonly (readonly CsvValue[])[]): string {
  const lines = [header, ...rows].map((row) => row.map(csvCell).join(','));
  return `${BOM}${lines.join('\r\n')}\r\n`;
}

/** A safe download name: "Unit test 1" → "unit-test-1-students.csv". */
export function csvFilename(title: string, suffix: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `${slug || 'report'}-${suffix}.csv`;
}
