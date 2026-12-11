import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Alert } from '@/components/ui/alert';
import { buttonClass, panelClass } from '@/components/ui/styles';
import { messageForAttemptCode } from '@/lib/attempt/errors';
import { loadResult } from '@/lib/attempt/queries';
import { formatDateTime } from '@/lib/format';

export const metadata: Metadata = { title: 'Submitted' };

/** After submitting. Scores, ranks and solutions arrive with Phase 5; until release this is all a student sees. */
export default async function ResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data: r, error } = await loadResult(id);
  if (error === 'NOT_FOUND') notFound();
  if (!r) return <Alert tone="err">{messageForAttemptCode(error)}</Alert>;
  if (r.status === 'in_progress') redirect(`/s/attempt/${r.attempt_id}`);

  return (
    <>
      <h1 className="font-serif text-[28px] leading-tight font-bold tracking-tight">{r.test_title}</h1>
      <section className={`${panelClass} flex flex-col gap-3 p-[18px]`} aria-labelledby="sub-h">
        <h2 id="sub-h" className="font-serif text-xl font-bold">
          {r.status === 'auto_submitted' ? 'Time ran out: your answers were submitted' : 'Submitted'}
        </h2>
        <p className="text-sm text-ink-2">
          Received {formatDateTime(r.submitted_at)}. You answered{' '}
          <strong className="tabular-nums">
            {r.answered} of {r.questions}
          </strong>{' '}
          questions.
        </p>
        <p className="text-sm text-ink-2">
          Your score and the answers appear here after your teacher evaluates the test and releases results.
        </p>
        <Link href="/s" className={`${buttonClass('ink')} self-start`}>
          Back to my tests
        </Link>
      </section>
    </>
  );
}
