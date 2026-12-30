'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { Alert } from '@/components/ui/alert';
import {
  buttonClass,
  chipClass,
  labelClass,
  panelClass,
  tableClass,
  textareaClass,
} from '@/components/ui/styles';
import { CSV_TEMPLATE, parsePeopleCsv, type PeopleRow } from '@/lib/people/csv';
import { describeRowError, type UpsertReport } from '@/lib/people/row-errors';
import { commitImport, previewImport } from '../actions';

const ACTION_LABEL = { create: 'New', update: 'Update', unchanged: 'No change', error: 'Error' } as const;
const ACTION_TONE = { create: 'ok', update: 'info', unchanged: 'neutral', error: 'bad' } as const;

/** Add people from CSV (PLAN §8.2, ADM-12): read the file, preview every row on the server, then commit. */
export function ImportWizard() {
  const [text, setText] = useState('');
  const [rows, setRows] = useState<PeopleRow[] | null>(null);
  const [report, setReport] = useState<UpsertReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const reset = () => {
    setRows(null);
    setReport(null);
    setError(null);
  };

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (file.size > 2_000_000) {
      setError('That file is larger than 2 MB. Split it and upload each part.');
      return;
    }
    setText(await file.text());
    reset();
  }

  function check() {
    reset();
    const parsed = parsePeopleCsv(text);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    startTransition(async () => {
      const result = await previewImport(parsed.rows);
      if ('error' in result) setError(result.error);
      else {
        setRows(parsed.rows);
        setReport(result);
      }
    });
  }

  function commit() {
    if (!rows) return;
    startTransition(async () => {
      const result = await commitImport(rows);
      if ('error' in result) setError(result.error);
      else setReport(result);
    });
  }

  const s = report?.summary;
  const templateHref = `data:text/csv;charset=utf-8,${encodeURIComponent(CSV_TEMPLATE)}`;

  return (
    <div className="flex flex-col gap-[18px]">
      <section className={`${panelClass} flex flex-col gap-3 p-[18px]`} aria-labelledby="step-file">
        <h2 id="step-file" className="text-base font-semibold">
          1. Choose a CSV file
        </h2>
        <p className="text-sm text-ink-3">
          Columns: <code>email, full_name, roll_no, phone, role, batches</code>. Role is student or teacher.
          Separate several batches with a semicolon. Existing people are matched by email and keep their role.{' '}
          <a href={templateHref} download="ace-people-template.csv" className="text-ink underline">
            Download a template
          </a>
          .
        </p>
        <div>
          <label htmlFor="csv-file" className={labelClass}>
            CSV file
          </label>
          <input
            id="csv-file"
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => onFile(e.target.files?.[0])}
            className="text-sm file:mr-3 file:min-h-10 file:cursor-pointer file:rounded-[8px] file:border file:border-line file:bg-surface file:px-4 file:font-semibold"
          />
        </div>
        <div>
          <label htmlFor="csv-text" className={labelClass}>
            Or paste the rows
          </label>
          <textarea
            id="csv-text"
            rows={6}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              reset();
            }}
            className={`${textareaClass} font-mono text-[13px]`}
            spellCheck={false}
          />
        </div>
        <div>
          <button
            type="button"
            className={buttonClass('ink')}
            onClick={check}
            disabled={!text.trim() || pending}
            aria-busy={pending && !report}
          >
            {pending && !report ? 'Checking…' : 'Check file'}
          </button>
        </div>
        {error ? (
          <Alert tone="err" live>
            <span>{error}</span>
          </Alert>
        ) : null}
      </section>

      {report && s ? (
        <section className={`${panelClass} overflow-hidden`} aria-labelledby="step-preview">
          <div className="flex flex-wrap items-center gap-2.5 border-b border-line-2 px-[18px] py-3.5">
            <h2 id="step-preview" className="text-base font-semibold">
              2. {report.committed ? 'Saved' : 'Check and save'}
            </h2>
            <span className={chipClass('ok')}>{s.create} new</span>
            <span className={chipClass('info')}>{s.update} updated</span>
            <span className={chipClass()}>{s.unchanged} no change</span>
            {s.errors ? <span className={chipClass('bad')}>{s.errors} with errors</span> : null}
            <span className="flex-1" />
            {report.committed ? (
              <Link href="/a/people?tab=students" className={buttonClass('primary')}>
                Go to People
              </Link>
            ) : (
              <button
                type="button"
                className={buttonClass('primary')}
                onClick={commit}
                disabled={s.errors > 0 || pending}
                aria-busy={pending}
              >
                {pending
                  ? 'Saving…'
                  : `Save ${s.create + s.update} ${s.create + s.update === 1 ? 'person' : 'people'}`}
              </button>
            )}
          </div>
          <div role="status" className="px-[18px] py-3 text-sm">
            {report.committed
              ? 'Done. Everyone in the file can now sign in with Google.'
              : s.errors > 0
                ? 'Nothing is saved while any row has an error. Fix the rows marked below in your file, then check it again.'
                : 'Everything looks right. Nothing is saved until you press Save.'}
          </div>
          <div
            className="max-h-[480px] overflow-auto"
            role="region"
            aria-label="Rows in the file"
            tabIndex={0}
          >
            <table className={tableClass}>
              <thead>
                <tr>
                  <th scope="col">Line</th>
                  <th scope="col">Email</th>
                  <th scope="col">Result</th>
                  <th scope="col">Problem</th>
                </tr>
              </thead>
              <tbody>
                {[...report.rows]
                  .sort(
                    (a, b) => Number(b.action === 'error') - Number(a.action === 'error') || a.row - b.row,
                  )
                  .map((r) => (
                    <tr key={r.row}>
                      <td className="tabular-nums">{r.row + 1}</td>
                      <td className="break-all">{r.email ?? '—'}</td>
                      <td>
                        <span className={chipClass(ACTION_TONE[r.action])}>{ACTION_LABEL[r.action]}</span>
                      </td>
                      <td className="text-ink-2">{r.errors.map(describeRowError).join(' ') || '—'}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
