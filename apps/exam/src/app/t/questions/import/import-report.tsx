'use client';

import Link from 'next/link';
import { chipClass, tableClass } from '@/components/ui/styles';
import { describeQuestionError } from '@/lib/questions/errors';
import type { ImportRow } from '@/lib/questions/import-file';
import { TYPE_SHORT } from '@/lib/questions/payload';

export interface ImportReportRow {
  row: number;
  status: 'ready' | 'duplicate' | 'error';
  errors: string[];
  duplicate_of: number | null;
  duplicate_in_file: number | null;
  new_topic: string | null;
}

export interface ImportReport {
  committed: boolean;
  dry_run: boolean;
  job_id?: string;
  summary: { total: number; ready: number; duplicates: number; skipped: number; errors: number };
  rows: ImportReportRow[];
}

export function isImportReport(v: unknown): v is ImportReport {
  return typeof v === 'object' && v !== null && 'summary' in v && Array.isArray((v as ImportReport).rows);
}

const TYPE_NAMES: Record<string, string> = TYPE_SHORT;

function Key({ row }: { row: ImportRow }) {
  if (row.type.toLowerCase().startsWith('num') || row.type.toLowerCase() === 'nat') {
    const range = [row.numeric_min, row.numeric_max].filter((v) => v !== null && v !== '').join(' – ');
    return <span className="tabular-nums">{range || '–'}</span>;
  }
  const letters = row.correct
    .toUpperCase()
    .replace(/OPTION_?/g, '')
    .split(/[;,|/\s]+/)
    .filter(Boolean);
  return (
    <span className="flex gap-1">
      {letters.map((l, i) => (
        <span
          key={i}
          className="grid size-6 place-items-center rounded-full bg-ink text-[11px] font-bold text-white"
        >
          {l}
        </span>
      ))}
    </span>
  );
}

interface ReportTableProps {
  rows: ImportRow[];
  lineNumbers: number[];
  report: ImportReport;
  onlyProblems: boolean;
}

/** The preview table (mockup "t-import"): every row with its key and its status in plain words. */
export function ReportTable({ rows, lineNumbers, report, onlyProblems }: ReportTableProps) {
  const shown = report.rows.filter((r) => !onlyProblems || r.status !== 'ready');
  return (
    <table className={tableClass}>
      <thead>
        <tr>
          <th scope="col">Row</th>
          <th scope="col">Question</th>
          <th scope="col">Type</th>
          <th scope="col">Key</th>
          <th scope="col">Status</th>
        </tr>
      </thead>
      <tbody>
        {shown.slice(0, 500).map((r) => {
          const row = rows[r.row - 1]!;
          const line = lineNumbers[r.row - 1] ?? r.row;
          return (
            <tr key={r.row} className={r.status === 'error' ? 'bg-bad-50/40' : undefined}>
              <td className="tabular-nums">{line}</td>
              <td className="max-w-[420px]">
                {row.stem ? (
                  <span className="line-clamp-2">{row.stem}</span>
                ) : row.stem_ta ? (
                  <span lang="ta" className="line-clamp-2 font-tamil">
                    {row.stem_ta}
                  </span>
                ) : (
                  <span className="text-ink-3">(empty)</span>
                )}
              </td>
              <td>{TYPE_NAMES[row.type.toLowerCase()] ?? row.type}</td>
              <td>
                <Key row={row} />
              </td>
              <td>
                <div className="flex flex-col items-start gap-1">
                  {r.status === 'ready' ? (
                    <span className={chipClass('ok')}>
                      Ready{r.new_topic ? `, adds topic "${r.new_topic}"` : ''}
                    </span>
                  ) : null}
                  {r.status === 'duplicate' ? (
                    <span className="flex items-center gap-2">
                      <span className={chipClass('warn')}>
                        {r.duplicate_of
                          ? `Looks like Q-${r.duplicate_of}`
                          : `Same as row ${lineNumbers[(r.duplicate_in_file ?? 1) - 1] ?? r.duplicate_in_file}`}
                      </span>
                      {r.duplicate_of ? (
                        <Link href={`/t/questions?q=Q-${r.duplicate_of}`} target="_blank" className="text-xs">
                          Compare
                        </Link>
                      ) : null}
                    </span>
                  ) : null}
                  {r.errors.map((e) => (
                    <span key={e} className={`${chipClass('bad')} whitespace-normal`}>
                      {describeQuestionError(e)}
                    </span>
                  ))}
                </div>
              </td>
            </tr>
          );
        })}
      </tbody>
      {shown.length > 500 ? (
        <tfoot>
          <tr>
            <td colSpan={5} className="text-sm text-ink-3">
              Showing the first 500 of {shown.length.toLocaleString('en-IN')} rows.
            </td>
          </tr>
        </tfoot>
      ) : null}
    </table>
  );
}
