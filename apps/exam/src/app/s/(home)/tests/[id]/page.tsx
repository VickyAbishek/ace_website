import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { RichText } from '@/components/content/rich-text';
import { Alert } from '@/components/ui/alert';
import { buttonClass, chipClass, panelClass } from '@/components/ui/styles';
import { messageForAttemptCode } from '@/lib/attempt/errors';
import { loadOverview, type TestOverview } from '@/lib/attempt/queries';
import { formatDateTime } from '@/lib/format';
import { formatMarks } from '@/lib/tests/draft';
import { describeRules, describeWindow } from '../../describe';
import { StartForm } from './start-form';

export const metadata: Metadata = { title: 'Before you start' };

/** Instructions (PLAN §8.8): the rules, the marking and an "I have read" box before Start. */
export default async function TestInstructions({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data: t, error } = await loadOverview(id);
  if (error === 'NOT_FOUND') notFound();
  if (!t) return <Alert tone="err">{messageForAttemptCode(error)}</Alert>;

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-serif text-[28px] leading-tight font-bold tracking-tight">{t.title}</h1>
        {t.category ? <span className={chipClass('info')}>{t.category}</span> : null}
        {t.mode === 'practice' ? <span className={chipClass('info')}>Practice</span> : null}
      </div>

      <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <section className={`${panelClass} p-[18px]`} aria-labelledby="card-h">
          <h2 id="card-h" className="sr-only">
            Test details
          </h2>
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5 text-sm">
            <dt className="text-ink-3">Questions</dt>
            <dd className="font-semibold tabular-nums">
              {t.questions}
              {t.sections > 1 ? ` in ${t.sections} sections` : ''}
            </dd>
            <dt className="text-ink-3">Time</dt>
            <dd className="font-semibold">
              {t.duration_minutes ? `${t.duration_minutes + t.extra_minutes} minutes` : 'Untimed'}
            </dd>
            <dt className="text-ink-3">Marking</dt>
            <dd className="font-semibold tabular-nums">
              {formatMarks(t.default_marks, t.default_negative)} per question
            </dd>
            {t.blank_penalty > 0 ? (
              <>
                <dt className="text-ink-3">Blank answer</dt>
                <dd className="font-semibold tabular-nums">−{Number(t.blank_penalty)}</dd>
              </>
            ) : null}
            <dt className="text-ink-3">Total</dt>
            <dd className="font-semibold tabular-nums">{Number(t.total_marks)} marks</dd>
            <dt className="text-ink-3">Window</dt>
            <dd>{describeWindow(t, t.server_now)}</dd>
          </dl>
        </section>

        <section className={`${panelClass} flex flex-col gap-4 p-[18px]`} aria-labelledby="rules-h">
          <h2 id="rules-h" className="font-serif text-lg font-bold">
            Before you start
          </h2>
          <ul className="flex list-disc flex-col gap-2 pl-5 text-sm text-ink-2">
            {ruleLines(t).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          {t.instructions ? (
            <div className="rounded-md bg-sunk p-3 text-sm">
              <RichText>{t.instructions}</RichText>
            </div>
          ) : null}
          <Action t={t} />
        </section>
      </div>
    </>
  );
}

function ruleLines(t: TestOverview): string[] {
  const lines = [describeRules(t)];
  if (t.duration_minutes) {
    lines.push('The timer starts when you press Start and keeps running even if you close the page.');
  }
  if (t.closes_at)
    lines.push(`The test closes at ${formatDateTime(t.closes_at)}. Start late and you get less time.`);
  lines.push(
    "Answers save as you go. If the internet drops, keep answering: they sync when you're back online.",
  );
  lines.push('Opening the test on another phone or tab moves it there, and the first one stops.');
  lines.push('Leaving the test to use another app is recorded and shown to your teacher.');
  if (t.answer_not_known_option) {
    lines.push(
      'Each single-answer question has an option E, "Answer not known". It scores 0; a blank answer loses marks.',
    );
  }
  lines.push(
    t.evaluation_mode === 'instant'
      ? 'Your score appears after you submit.'
      : 'Your score and the answers appear after your teacher evaluates the test and releases results.',
  );
  return lines;
}

function Action({ t }: { t: TestOverview }) {
  if (t.state === 'in_progress' && t.live_attempt_id) {
    return (
      <Link href={`/s/attempt/${t.live_attempt_id}`} className={`${buttonClass('primary', 'lg')} self-start`}>
        Resume test
      </Link>
    );
  }
  if (t.state === 'open')
    return (
      <StartForm
        testId={t.id}
        label={t.attempts_used > 0 ? 'Start again' : t.mode === 'practice' ? 'Start practice' : 'Start test'}
      />
    );
  const text: Record<string, string> = {
    upcoming: `This test opens ${formatDateTime(t.opens_at)}.`,
    submitted: 'You have submitted this test.',
    missed: 'This test has closed.',
  };
  return <Alert tone="info">{text[t.state] ?? 'This test is not open.'}</Alert>;
}
