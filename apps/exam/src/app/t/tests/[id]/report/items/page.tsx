import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Alert } from '@/components/ui/alert';
import { chipClass, panelClass } from '@/components/ui/styles';
import { requireArea } from '@/lib/auth/session';
import { messageForCode } from '@/lib/errors';
import { loadItemsReport } from '@/lib/reports/queries';
import type { ItemReport } from '@/lib/reports/types';
import { formatDuration, formatScore } from '@/lib/results/format';
import { ReportNav } from '../report-nav';

export const metadata: Metadata = { title: 'Item analysis' };

const LETTERS = 'ABCDEF';

/**
 * Item analysis (PLAN §8.7): per question % correct, % skipped, discrimination, the option distribution and
 * average time, with "check key?" flags first and one click to the key correction on the evaluation screen.
 */
export default async function ItemAnalysisPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireArea('staff');
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const flaggedOnly = (await searchParams).flagged === '1';
  const { data: r, error } = await loadItemsReport(id);
  if (error === 'NOT_FOUND') notFound();
  if (!r) return <Alert tone="err">{messageForCode(error)}</Alert>;

  const flagged = r.items.filter((i) => i.flagged);
  const shown = flaggedOnly ? flagged : r.items;

  return (
    <>
      <ReportNav test={r.test} current="items" />
      {!r.ready ? (
        <p className={`${panelClass} p-6 text-sm text-ink-2`}>
          Question statistics appear once the test is evaluated. {r.counts.submitted} of {r.counts.assigned}{' '}
          assigned students have submitted.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <p className="flex-1 text-sm text-ink-2">
              {flagged.length === 0
                ? 'No question looks wrong. '
                : `${flagged.length} ${flagged.length === 1 ? 'question needs' : 'questions need'} a key check: fewer than 20% got it right, or weaker students did better on it than stronger ones. `}
              Discrimination compares the top and bottom 27% of scorers (−1 to 1; below 0 is a warning).
            </p>
            <nav aria-label="Filter questions" className="flex gap-1">
              <Link
                href={`/t/tests/${r.test.id}/report/items`}
                aria-current={!flaggedOnly ? 'page' : undefined}
                className={chipClass(!flaggedOnly ? 'brand' : 'neutral')}
              >
                All ({r.items.length})
              </Link>
              <Link
                href={`/t/tests/${r.test.id}/report/items?flagged=1`}
                aria-current={flaggedOnly ? 'page' : undefined}
                className={chipClass(flaggedOnly ? 'brand' : 'neutral')}
              >
                Check key? ({flagged.length})
              </Link>
            </nav>
          </div>
          <ol className="flex flex-col gap-3">
            {shown.map((item) => (
              <ItemCard key={item.id} item={item} testId={r.test.id} canEdit={r.test.can_edit} />
            ))}
          </ol>
        </>
      )}
    </>
  );
}

function pct(v: number | string | null): string {
  return v === null ? '–' : `${formatScore(v)}%`;
}

function ItemCard({ item, testId, canEdit }: { item: ItemReport; testId: string; canEdit: boolean }) {
  const st = item.stats;
  const keyIds = new Set(item.key?.correct_option_ids ?? []);
  const answeredOptions = item.options.reduce((sum, o) => sum + o.count, 0);
  return (
    <li
      className={`${panelClass} flex flex-col gap-3 p-[18px] ${item.flagged ? 'border-bad' : ''}`}
      aria-labelledby={`q-${item.id}`}
    >
      <div className="flex flex-wrap items-start gap-2">
        <h2 id={`q-${item.id}`} className="min-w-0 flex-1 text-sm font-semibold">
          <span className="mr-1.5 tabular-nums text-ink-3">Q{item.number}</span>
          <span className="font-normal">{item.stem}</span>
        </h2>
        {item.flagged ? <span className={chipClass('bad')}>Check key?</span> : null}
        {item.status !== 'active' ? (
          <span className={chipClass(item.status === 'bonus' ? 'info' : 'neutral')}>
            {item.status === 'bonus' ? 'Bonus' : 'Dropped'}
          </span>
        ) : null}
        {item.key?.overridden ? <span className={chipClass('warn')}>Key corrected</span> : null}
      </div>

      <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-5">
        <Stat label="Correct" value={pct(st.pct_correct)} />
        <Stat label="Skipped" value={pct(st.pct_skipped)} />
        <Stat
          label="Discrimination"
          value={st.discrimination === null ? '–' : formatScore(st.discrimination)}
        />
        <Stat label="Avg. time" value={formatDuration(st.avg_time_ms)} />
        <Stat label="Answers" value={`${st.correct} right · ${st.wrong} wrong`} />
      </dl>

      {item.options.length > 0 ? (
        <table className="w-full max-w-xl text-sm">
          <caption className="sr-only">Who chose each option</caption>
          <tbody>
            {item.options.map((o, i) => {
              const share = answeredOptions > 0 ? (o.count / answeredOptions) * 100 : 0;
              const isKey = keyIds.has(o.id);
              return (
                <tr key={o.id}>
                  <th scope="row" className="w-8 py-1 pr-2 text-left font-semibold text-ink-2">
                    {LETTERS[i]}
                  </th>
                  <td className="py-1 pr-3">
                    <span className="line-clamp-1">{o.text}</span>
                  </td>
                  <td className="w-40 py-1" aria-hidden="true">
                    <div className="h-2 rounded-full bg-line-2">
                      <div
                        className={`h-2 rounded-full ${isKey ? 'bg-ok' : 'bg-ink-3'}`}
                        style={{ width: `${share}%` }}
                      />
                    </div>
                  </td>
                  <td className="w-24 py-1 pl-3 text-right tabular-nums">
                    {o.count}
                    {isKey ? <span className="ml-1.5 text-xs font-semibold text-ok">✓ key</span> : null}
                  </td>
                </tr>
              );
            })}
            {st.not_known > 0 ? (
              <tr>
                <th scope="row" className="py-1 pr-2 text-left font-semibold text-ink-2">
                  E
                </th>
                <td className="py-1 pr-3 text-ink-3">Answer not known</td>
                <td />
                <td className="py-1 pl-3 text-right tabular-nums">{st.not_known}</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      ) : null}

      {item.flagged && canEdit ? (
        <p className="text-sm">
          <Link href={`/t/tests/${testId}/evaluate#item-${item.id}`}>Check or correct the key</Link>
        </p>
      ) : null}
    </li>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-ink-3">{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
