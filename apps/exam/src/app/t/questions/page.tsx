import type { Metadata } from 'next';
import Link from 'next/link';
import { Alert } from '@/components/ui/alert';
import {
  buttonClass,
  chipClass,
  inputClass,
  labelClass,
  panelClass,
  selectClass,
  tableClass,
  type Tone,
} from '@/components/ui/styles';
import { requireArea } from '@/lib/auth/session';
import { messageForCode } from '@/lib/errors';
import { formatDate } from '@/lib/format';
import { DIFFICULTY_LABEL, QUESTION_TYPES, TYPE_LABEL } from '@/lib/questions/payload';
import { loadTaxonomy, searchBank, type BankFilters, type BankRow } from '@/lib/questions/queries';

export const metadata: Metadata = { title: 'Question bank' };

type Search = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;

const TAMIL: Record<BankRow['tamil'], { label: string; tone: Tone }> = {
  full: { label: 'Full', tone: 'ok' },
  partial: { label: 'Partial', tone: 'warn' },
  none: { label: '–', tone: 'neutral' },
};
const TYPE_TONE: Record<BankRow['type'], Tone | null> = { single: null, multiple: 'flag', numeric: 'info' };

function pageHref(params: Search, page: number): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    const value = one(v);
    if (value && k !== 'page') q.set(k, value);
  }
  if (page > 1) q.set('page', String(page));
  const s = q.toString();
  return s ? `/t/questions?${s}` : '/t/questions';
}

export default async function QuestionBankPage({ searchParams }: { searchParams: Promise<Search> }) {
  await requireArea('staff');
  const params = await searchParams;
  const page = Math.max(1, Number(one(params.page)) || 1);
  const archived = one(params.view) === 'archived';
  const filters: BankFilters = {
    q: one(params.q),
    category_id: one(params.category),
    subject_id: one(params.subject),
    type: one(params.type),
    difficulty: one(params.difficulty),
    owner: one(params.owner),
    archived,
  };
  const [taxonomy, result] = await Promise.all([loadTaxonomy(), searchBank(filters, page)]);
  const filtered = Object.entries(filters).some(([k, v]) => k !== 'archived' && v);

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-serif text-[28px] leading-tight font-bold tracking-tight">Question bank</h1>
        {'error' in result ? null : (
          <span className="text-sm text-ink-3 tabular-nums">
            {result.total.toLocaleString('en-IN')} {result.total === 1 ? 'question' : 'questions'}
          </span>
        )}
        <span className="flex-1" />
        <Link href="/t/questions/import" className={buttonClass()}>
          Import from Excel
        </Link>
        <Link href="/t/questions/new" className={buttonClass('primary')}>
          New question
        </Link>
      </div>

      <form method="get" className="flex flex-wrap items-end gap-2" aria-label="Filter questions">
        {archived ? <input type="hidden" name="view" value="archived" /> : null}
        <div className="min-w-[240px] flex-1">
          <label htmlFor="q" className="sr-only">
            Search question text
          </label>
          <input
            id="q"
            name="q"
            type="search"
            defaultValue={filters.q}
            placeholder="Search English or Tamil text, or Q-12"
            className={inputClass}
          />
        </div>
        <Filter
          name="category"
          label="Category"
          value={filters.category_id}
          options={taxonomy.categories.map((c) => [c.id, c.short_name ?? c.name])}
        />
        <Filter
          name="subject"
          label="Subject"
          value={filters.subject_id}
          options={taxonomy.subjects.map((s) => [s.id, s.name])}
        />
        <Filter
          name="type"
          label="Type"
          value={filters.type}
          options={QUESTION_TYPES.map((t) => [t, TYPE_LABEL[t]])}
        />
        <Filter
          name="difficulty"
          label="Difficulty"
          value={filters.difficulty}
          options={Object.entries(DIFFICULTY_LABEL)}
        />
        <Filter
          name="owner"
          label="Owner"
          value={filters.owner}
          options={[['me', 'Mine']]}
          allLabel="Anyone"
        />
        <button type="submit" className={buttonClass('ink')}>
          Apply
        </button>
        {filtered ? (
          <Link
            href={archived ? '/t/questions?view=archived' : '/t/questions'}
            className={buttonClass('ghost')}
          >
            Clear
          </Link>
        ) : null}
      </form>

      <nav aria-label="Bank views" className="flex gap-1 text-sm">
        <Link href="/t/questions" aria-current={archived ? undefined : 'page'} className={viewTab}>
          In use
        </Link>
        <Link
          href="/t/questions?view=archived"
          aria-current={archived ? 'page' : undefined}
          className={viewTab}
        >
          Archived
        </Link>
      </nav>

      {'error' in result ? (
        <Alert tone="err">{messageForCode(result.error)}</Alert>
      ) : (
        <section className={`${panelClass} relative overflow-x-auto`} aria-label="Questions" tabIndex={0}>
          {result.rows.length === 0 ? (
            <p className="p-5 text-sm text-ink-3">
              {filtered
                ? 'No questions match these filters. Clear a filter or search for other words.'
                : archived
                  ? 'Nothing is archived.'
                  : 'The bank is empty. Write a question, or import your Excel sheet.'}
            </p>
          ) : (
            <BankTable rows={result.rows} />
          )}
          {result.total > result.page_size ? (
            <div className="flex items-center gap-2 border-t border-line-2 px-4 py-2.5">
              <span className="text-xs text-ink-3 tabular-nums">
                {(result.page - 1) * result.page_size + 1}–
                {Math.min(result.page * result.page_size, result.total)} of{' '}
                {result.total.toLocaleString('en-IN')}
              </span>
              <span className="flex-1" />
              {result.page > 1 ? (
                <Link href={pageHref(params, result.page - 1)} className={buttonClass('default', 'sm')}>
                  Previous
                </Link>
              ) : null}
              {result.page * result.page_size < result.total ? (
                <Link href={pageHref(params, result.page + 1)} className={buttonClass('default', 'sm')}>
                  Next
                </Link>
              ) : null}
            </div>
          ) : null}
        </section>
      )}
    </>
  );
}

const viewTab =
  'rounded-[8px] px-3 py-1.5 font-semibold text-ink-3 no-underline hover:bg-sunk aria-[current=page]:bg-surface aria-[current=page]:text-ink aria-[current=page]:shadow-[inset_0_0_0_1px_var(--ace-line)]';

function Filter({
  name,
  label,
  value,
  options,
  allLabel = 'All',
}: {
  name: string;
  label: string;
  value: string | undefined;
  options: [string, string][];
  allLabel?: string;
}) {
  return (
    <div>
      <label htmlFor={`f-${name}`} className={labelClass}>
        {label}
      </label>
      <select
        id={`f-${name}`}
        name={name}
        defaultValue={value ?? ''}
        className={`${selectClass} w-auto min-w-[130px]`}
      >
        <option value="">{allLabel}</option>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </div>
  );
}

function BankTable({ rows }: { rows: BankRow[] }) {
  return (
    <table className={tableClass}>
      <thead>
        <tr>
          <th scope="col">Question</th>
          <th scope="col">Type</th>
          <th scope="col">Subject · topic</th>
          <th scope="col">Difficulty</th>
          <th scope="col">Tamil</th>
          <th scope="col">Last used</th>
          <th scope="col">Used</th>
          <th scope="col">Ver.</th>
          <th scope="col">
            <span className="sr-only">Actions</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => {
          const tone = TYPE_TONE[r.type];
          return (
            <tr key={r.id}>
              <td className="max-w-[440px]">
                <div className="line-clamp-2" lang={r.stem_ta && !r.stem ? 'ta' : undefined}>
                  {r.stem}
                </div>
                <div className="text-xs text-ink-3">
                  Q-{r.number}
                  {r.mine ? '' : ` · by ${r.owner_name}`}
                </div>
              </td>
              <td>
                {tone ? (
                  <span className={chipClass(tone)}>{TYPE_LABEL[r.type].split(' ')[0]}</span>
                ) : (
                  'Single'
                )}
              </td>
              <td>
                {r.subject}
                {r.topic ? ` · ${r.topic}` : ''}
              </td>
              <td>{r.difficulty ? DIFFICULTY_LABEL[r.difficulty] : <span className="text-ink-3">–</span>}</td>
              <td>
                {r.tamil === 'none' ? (
                  <span className="text-ink-3">–</span>
                ) : (
                  <span className={chipClass(TAMIL[r.tamil].tone)}>{TAMIL[r.tamil].label}</span>
                )}
              </td>
              <td className="whitespace-nowrap">
                {r.last_used_at ? formatDate(r.last_used_at) : <span className="text-ink-3">Never</span>}
              </td>
              <td className="tabular-nums">{r.times_used}</td>
              <td>v{r.version_no}</td>
              <td>
                <Link
                  href={`/t/questions/${r.id}`}
                  className={buttonClass('default', 'sm')}
                  aria-label={`${r.can_edit ? 'Edit' : 'Open'} Q-${r.number}`}
                >
                  {r.can_edit ? 'Edit' : 'Open'}
                </Link>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
