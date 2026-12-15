import Link from 'next/link';
import { chipClass } from '@/components/ui/styles';
import { formatDateTime } from '@/lib/format';
import type { ReportHeader } from '@/lib/reports/types';

const PHASE: Partial<
  Record<ReportHeader['result_phase'], { label: string; tone: Parameters<typeof chipClass>[0] }>
> = {
  open: { label: 'Open', tone: 'ok' },
  awaiting: { label: 'Awaiting evaluation', tone: 'warn' },
  evaluated: { label: 'Evaluated, not released', tone: 'info' },
  released: { label: 'Released', tone: 'ok' },
};

/** Title, status and the Students / Item analysis tabs shared by both report pages. */
export function ReportNav({ test, current }: { test: ReportHeader; current: 'students' | 'items' }) {
  const chip = PHASE[test.result_phase];
  const tabs = [
    { id: 'students', label: 'Students', href: `/t/tests/${test.id}/report` },
    { id: 'items', label: 'Item analysis', href: `/t/tests/${test.id}/report/items` },
  ] as const;
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <Link href={`/t/tests/${test.id}/evaluate`} className="text-sm">
            ← Evaluation
          </Link>
          <h1 className="font-serif text-[28px] leading-tight font-bold tracking-tight">{test.title}</h1>
          <p className="text-sm text-ink-3">
            {[test.category, `${test.questions} questions`, `Closed ${formatDateTime(test.closes_at)}`]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
        {chip ? <span className={chipClass(chip.tone)}>{chip.label}</span> : null}
      </div>
      <nav aria-label="Report views" className="flex flex-wrap gap-1 border-b border-line">
        {tabs.map((t) => (
          <Link
            key={t.id}
            href={t.href}
            aria-current={current === t.id ? 'page' : undefined}
            className="-mb-px border-b-2 border-transparent px-3 py-2 text-sm font-semibold text-ink-3 no-underline hover:text-ink aria-[current=page]:border-brand-700 aria-[current=page]:text-ink"
          >
            {t.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
