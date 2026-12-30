'use client';

import Link from 'next/link';
import { useMemo, useState, useTransition } from 'react';
import { Alert } from '@/components/ui/alert';
import { buttonClass, chipClass, labelClass, panelClass, selectClass } from '@/components/ui/styles';
import { messageForError } from '@/lib/errors';
import { messageForQuestionError } from '@/lib/questions/errors';
import {
  parseImportFile,
  TEMPLATE_HEADERS,
  TEMPLATE_ROWS,
  templateCsv,
  type ImportDefaults,
  type ImportRow,
  type ParsedFile,
} from '@/lib/questions/import-file';
import {
  applyMatches,
  findUnknownNames,
  nameKey,
  type NameMatches,
  type UnknownName,
} from '@/lib/questions/import-names';
import type { Taxonomy } from '@/lib/questions/queries';
import { createClient } from '@/lib/supabase/client';
import { isImportReport, ReportTable, type ImportReport } from './import-report';
import { NameFixes } from './name-fixes';

type Step = 'upload' | 'check' | 'done';

const count = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString('en-IN')} ${n === 1 ? one : many}`;

function download(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function downloadXlsxTemplate() {
  const { default: writeXlsxFile } = await import('write-excel-file/browser');
  const header = TEMPLATE_HEADERS.map((h) => ({ value: h, fontWeight: 'bold' as const }));
  const body = TEMPLATE_ROWS.map((r) => r.map((v) => (v ? { value: v } : null)));
  await writeXlsxFile([header, ...body], { sheet: 'Questions', stickyRowsCount: 1 }).toFile(
    'ace-questions-template.xlsx',
  );
}

/**
 * Import questions from Excel or CSV (PLAN §8.4, mockup "t-import"): upload → check (dry run) → import.
 * The browser calls the RPC directly with the signed-in session: a 2,000-row file can be larger than a
 * Server Action body, and `import_questions` checks the caller and every row itself.
 */
export function ImportWizard({ taxonomy, isAdmin }: { taxonomy: Taxonomy; isAdmin: boolean }) {
  const [step, setStep] = useState<Step>('upload');
  const [file, setFile] = useState<File | null>(null);
  const [defaults, setDefaults] = useState<ImportDefaults>({ type: 'single' });
  const [parsed, setParsed] = useState<ParsedFile | null>(null);
  const [report, setReport] = useState<ImportReport | null>(null);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  // Subjects and topics created during this import join the lists straight away.
  const [known, setKnown] = useState<Taxonomy>(taxonomy);
  const [matches, setMatches] = useState<NameMatches>({});
  const [creating, setCreating] = useState<string | null>(null);
  const [onlyProblems, setOnlyProblems] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // The rows as they will be imported: the file's rows with every matched name replaced.
  const rows = useMemo(() => (parsed ? applyMatches(parsed.rows, matches) : []), [parsed, matches]);
  const unknown = useMemo(() => findUnknownNames(rows, known), [rows, known]);

  async function run(rows: ImportRow[], dryRun: boolean, name: string): Promise<ImportReport | null> {
    const { data, error: rpcError } = await createClient().rpc('import_questions', {
      p_rows: rows as never,
      p_dry_run: dryRun,
      // Names are fixed on this screen first, so the import itself never creates a topic.
      p_options: { skip_duplicates: skipDuplicates, create_missing_topics: false, filename: name },
    });
    if (rpcError || !isImportReport(data)) {
      setError(messageForQuestionError(rpcError));
      return null;
    }
    return data;
  }

  function check(nextFile: File | null = file, nextDefaults: ImportDefaults = defaults) {
    if (!nextFile) return;
    setError(null);
    setReport(null);
    startTransition(async () => {
      const result = await parseImportFile(nextFile, nextDefaults);
      if (!result.ok) {
        setParsed(null);
        setStep('upload');
        setError(result.error);
        return;
      }
      setParsed(result);
      const dry = await run(applyMatches(result.rows, matches), true, nextFile.name);
      if (dry) {
        setReport(dry);
        setOnlyProblems(dry.summary.errors + dry.summary.duplicates > 0);
        setStep('check');
      }
    });
  }

  /** Check the rows again after a name was matched or created (the file itself is not read again). */
  function recheck(nextRows: ImportRow[]) {
    if (!file) return;
    setError(null);
    startTransition(async () => {
      const dry = await run(nextRows, true, file.name);
      if (dry) setReport(dry);
    });
  }

  function matchName(u: UnknownName, existing: string) {
    if (!parsed) return;
    const next = { ...matches, [nameKey(u.kind, u.name, u.subject)]: existing };
    setMatches(next);
    recheck(applyMatches(parsed.rows, next));
  }

  /** Admins only: add the subject or topic now (the database checks the role), then check again. */
  function createName(u: UnknownName) {
    const key = nameKey(u.kind, u.name, u.subject);
    const subjectId = known.subjects.find((x) => x.name === u.subject)?.id;
    if (u.kind === 'topic' && !subjectId) return;
    setCreating(key);
    setError(null);
    startTransition(async () => {
      const supabase = createClient();
      if (u.kind === 'subject') {
        const { data, error: e } = await supabase.from('subjects').insert({ name: u.name }).select('id, name').single();
        if (e || !data) return setError(messageForError(e));
        setKnown((k) => ({ ...k, subjects: [...k.subjects, data] }));
      } else {
        const { data, error: e } = await supabase
          .from('topics')
          .insert({ subject_id: subjectId!, name: u.name })
          .select('id, subject_id, name')
          .single();
        if (e || !data) return setError(messageForError(e));
        setKnown((k) => ({ ...k, topics: [...k.topics, data] }));
      }
      if (file) {
        const dry = await run(rows, true, file.name);
        if (dry) setReport(dry);
      }
    });
  }

  function commit() {
    if (!parsed || !file) return;
    setError(null);
    startTransition(async () => {
      const result = await run(rows, false, file.name);
      if (!result) return;
      setReport(result);
      if (result.committed) setStep('done');
      else
        setError(
          'Some rows changed since the check. Look at the red rows, fix the file and upload it again.',
        );
    });
  }

  const setDefault = (patch: ImportDefaults) => {
    const next = { ...defaults, ...patch };
    setDefaults(next);
    if (file) check(file, next);
  };

  const s = report?.summary;
  const importCount = report ? report.rows.filter((r) => r.status === 'ready').length : 0;
  const duplicates = report ? report.rows.filter((r) => r.status === 'duplicate').length : 0;
  const willImport = importCount + (skipDuplicates ? 0 : duplicates);

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="font-serif text-[28px] leading-tight font-bold tracking-tight">Import from Excel</h1>
        <span className="flex-1" />
        <button
          type="button"
          className={buttonClass('default', 'sm')}
          onClick={() =>
            download(
              'ace-questions-template.csv',
              new Blob([templateCsv()], { type: 'text/csv;charset=utf-8' }),
            )
          }
        >
          CSV template
        </button>
        <button
          type="button"
          className={buttonClass('default', 'sm')}
          onClick={() => void downloadXlsxTemplate()}
        >
          Excel template
        </button>
      </div>

      <ol className="flex flex-wrap gap-4 text-sm font-semibold" aria-label="Steps">
        {(['upload', 'check', 'done'] as const).map((k, i) => {
          const at = ['upload', 'check', 'done'].indexOf(step);
          const state = step === 'done' || i < at ? 'done' : i === at ? 'current' : 'todo';
          return (
            <li
              key={k}
              aria-current={state === 'current' ? 'step' : undefined}
              className={`flex items-center gap-2 ${state === 'todo' ? 'text-ink-3' : 'text-ink'}`}
            >
              <span
                className={`grid size-6 place-items-center rounded-full text-xs ${state === 'done' ? 'bg-ok text-white' : state === 'current' ? 'bg-ink text-white' : 'bg-line-2'}`}
              >
                {state === 'done' ? '✓' : i + 1}
              </span>
              {['Upload', 'Check', 'Import'][i]}
            </li>
          );
        })}
      </ol>

      {step === 'done' && report ? (
        <section className={`${panelClass} flex flex-col items-start gap-3 p-[18px]`} aria-live="polite">
          <h2 className="text-lg font-semibold">
            Imported {report.summary.ready.toLocaleString('en-IN')}{' '}
            {report.summary.ready === 1 ? 'question' : 'questions'}
          </h2>
          {report.summary.skipped ? (
            <p className="text-sm text-ink-3">{report.summary.skipped} possible duplicates were skipped.</p>
          ) : null}
          <div className="flex gap-2">
            <Link href="/t/questions?owner=me" className={buttonClass('primary')}>
              See them in the bank
            </Link>
            <button
              type="button"
              className={buttonClass()}
              onClick={() => {
                setStep('upload');
                setFile(null);
                setParsed(null);
                setReport(null);
                setMatches({});
              }}
            >
              Import another file
            </button>
          </div>
        </section>
      ) : (
        <section className={`${panelClass} flex flex-col gap-3 p-[18px]`} aria-label="File">
          <div className="flex flex-wrap items-center gap-3">
            <label className={buttonClass(file ? 'default' : 'ink')}>
              {file ? 'Upload fixed file' : 'Choose a file'}
              <input
                type="file"
                accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null;
                  e.target.value = '';
                  setFile(f);
                  check(f);
                }}
              />
            </label>
            {file ? (
              <div>
                <b>{file.name}</b>
                {parsed ? (
                  <div className="text-xs text-ink-3">
                    {count(parsed.rows.length, 'row')}
                    {parsed.legacyFormat ? ' · old 2025 format recognised' : ''}
                    {parsed.tamilRows ? ` · Tamil in ${count(parsed.tamilRows, 'row')}` : ''}
                    {parsed.ignoredColumns.length
                      ? ` · ignored columns: ${parsed.ignoredColumns.join(', ')}`
                      : ''}
                  </div>
                ) : null}
              </div>
            ) : (
              <p className="text-sm text-ink-3">
                CSV (UTF-8) or Excel .xlsx, first sheet, up to 2,000 questions and 5 MB.
              </p>
            )}
            <span className="flex-1" />
            {pending ? <span className="text-sm text-ink-3">Checking…</span> : null}
            {s && !pending ? (
              <span className="flex flex-wrap gap-1.5">
                <span className={chipClass('ok')}>{importCount.toLocaleString('en-IN')} ready</span>
                {duplicates ? (
                  <span className={chipClass('warn')}>{count(duplicates, 'possible duplicate')}</span>
                ) : null}
                {s.errors ? <span className={chipClass('bad')}>{count(s.errors, 'error')}</span> : null}
              </span>
            ) : null}
          </div>
          <div className="grid gap-3 border-t border-line-2 pt-3 sm:grid-cols-2">
            <DefaultSelect
              label="Exam category for rows that leave it empty"
              value={defaults.category}
              onChange={(v) => setDefault({ category: v })}
              options={known.categories.map((c) => c.name)}
              noneLabel="None: no exam category"
            />
            <DefaultSelect
              label="Subject for rows that leave it empty"
              value={defaults.subject}
              onChange={(v) => setDefault({ subject: v })}
              options={known.subjects.map((x) => x.name)}
              noneLabel="None: every row must name one"
            />
          </div>
        </section>
      )}

      {error ? (
        <Alert tone="err" live>
          {error}
        </Alert>
      ) : null}

      {step === 'check' && parsed && report ? (
        <>
          <NameFixes
            unknown={unknown}
            canCreate={isAdmin}
            disabled={pending}
            creating={pending ? creating : null}
            onMatch={matchName}
            onCreate={createName}
          />
          {report.summary.errors ? (
            <Alert tone="err">
              {unknown.length
                ? 'Fix the names above first. Anything still red after that needs fixing in your file: upload it again.'
                : `Fix the ${report.summary.errors} red ${report.summary.errors === 1 ? 'row' : 'rows'} in your file and upload it again.`}{' '}
              Nothing is saved until you press Import.
            </Alert>
          ) : (
            <Alert tone="ok">Every row can be imported. Nothing is saved until you press Import.</Alert>
          )}
          <div className="flex items-center gap-2 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={onlyProblems}
                onChange={(e) => setOnlyProblems(e.target.checked)}
              />
              Show only rows that need attention
            </label>
          </div>
          <section className={`${panelClass} relative overflow-x-auto`} aria-label="Rows" tabIndex={0}>
            <ReportTable
              rows={rows}
              lineNumbers={parsed.lineNumbers}
              report={report}
              onlyProblems={onlyProblems}
            />
          </section>
          <div className="flex flex-wrap items-center gap-3">
            {duplicates ? (
              <fieldset className="flex flex-wrap gap-4 text-sm">
                <legend className="sr-only">Possible duplicates</legend>
                <label className="flex min-h-10 items-center gap-2">
                  <input
                    type="radio"
                    name="dupes"
                    checked={skipDuplicates}
                    onChange={() => setSkipDuplicates(true)}
                  />{' '}
                  Skip possible duplicates
                </label>
                <label className="flex min-h-10 items-center gap-2">
                  <input
                    type="radio"
                    name="dupes"
                    checked={!skipDuplicates}
                    onChange={() => setSkipDuplicates(false)}
                  />{' '}
                  Import them anyway
                </label>
              </fieldset>
            ) : null}
            <span className="flex-1" />
            <button
              type="button"
              className={buttonClass('primary')}
              onClick={commit}
              disabled={pending || report.summary.errors > 0 || willImport === 0}
              aria-busy={pending}
            >
              {pending
                ? 'Importing…'
                : `Import ${willImport.toLocaleString('en-IN')} ${willImport === 1 ? 'question' : 'questions'}`}
            </button>
          </div>
        </>
      ) : null}
    </>
  );
}

function DefaultSelect({
  label,
  value,
  onChange,
  options,
  noneLabel,
}: {
  label: string;
  value: string | undefined;
  onChange: (v: string | undefined) => void;
  options: string[];
  /** What an empty choice means for rows that leave the column empty. */
  noneLabel: string;
}) {
  const id = `default-${label.split(' ')[0]!.toLowerCase()}`;
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <select
        id={id}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value || undefined)}
        className={selectClass}
      >
        <option value="">{noneLabel}</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </div>
  );
}
