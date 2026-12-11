import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { RichText } from '@/components/content/rich-text';
import { Alert } from '@/components/ui/alert';
import { buttonClass, panelClass } from '@/components/ui/styles';
import { requireArea } from '@/lib/auth/session';
import { formatDateTime } from '@/lib/format';
import { signMedia } from '@/lib/questions/queries';
import { formatMarks } from '@/lib/tests/draft';
import { describeTestError } from '@/lib/tests/errors';
import { previewTest, type PreviewPaper } from '@/lib/tests/queries';

export const metadata: Metadata = { title: 'Preview' };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LETTERS = 'ABCDEF';

/**
 * The paper as a student would see it (TST-07): stems and options only, from preview_test, which returns no keys
 * or explanations and creates no attempt. Options are in authoring order here; each student gets their own shuffle.
 */
export default async function PreviewPage({ params }: { params: Promise<{ id: string }> }) {
  await requireArea('staff');
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const paper = await previewTest(id);
  if ('error' in paper) {
    if (paper.error === 'NOT_FOUND') notFound();
    return <Alert tone="err">{describeTestError(paper.error)}</Alert>;
  }
  const media = await signMedia([...new Set(paper.items.flatMap((i) => i.media))]);
  const t = paper.test;
  const total = paper.items.reduce((n, i) => n + i.marks, 0);
  // Numbered through the whole paper, section by section (the RPC returns items in that order).
  const numberOf = new Map(paper.items.map((i, k) => [i.id, k + 1]));

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-serif text-[28px] leading-tight font-bold tracking-tight">{t.title}</h1>
        <span className="flex-1" />
        <Link href={`/t/tests/${t.id}?step=review`} className={buttonClass()}>
          Back to the test
        </Link>
      </div>
      <Alert tone="info">
        <span>
          Preview: this is what students see. Nothing is saved and no attempt is created.
          {t.shuffle_options ? ' Each student gets the options in their own order.' : ''}
          {t.shuffle_questions ? ' Questions are shuffled within each section.' : ''}
        </span>
      </Alert>
      <section className={`${panelClass} flex flex-col gap-2 p-5`} aria-label="Before you start">
        <p className="text-sm text-ink-2 tabular-nums">
          {paper.items.length} questions · {Math.round(total * 1000) / 1000} marks ·{' '}
          {t.duration_minutes ? `${t.duration_minutes} minutes` : 'untimed'} · opens{' '}
          {formatDateTime(t.opens_at)} IST
        </p>
        {t.answer_not_known_option ? (
          <p className="text-sm">
            Choose <b>E, “Answer not known”</b> if you do not know an answer: it scores 0. A question left
            blank costs −{t.blank_penalty}.
          </p>
        ) : null}
        {t.instructions ? <RichText mediaUrls={media}>{t.instructions}</RichText> : null}
      </section>

      {paper.sections.map((s) => (
        <section key={s.id} className="flex flex-col gap-3" aria-label={s.title}>
          <h2 className="font-serif text-xl font-bold">{s.title}</h2>
          {s.instructions ? <p className="text-sm text-ink-2">{s.instructions}</p> : null}
          {paper.items
            .filter((i) => i.section_id === s.id)
            .map((i) => {
              return (
                <PreviewItem
                  key={i.id}
                  item={i}
                  n={numberOf.get(i.id) ?? 0}
                  notKnown={t.answer_not_known_option}
                  media={media}
                />
              );
            })}
        </section>
      ))}
    </>
  );
}

function PreviewItem({
  item,
  n,
  notKnown,
  media,
}: {
  item: PreviewPaper['items'][number];
  n: number;
  notKnown: boolean;
  media: Record<string, string>;
}) {
  return (
    <article className={`${panelClass} flex flex-col gap-3 p-5`} aria-label={`Question ${n}`}>
      <div className="flex items-center gap-2 text-xs text-ink-3">
        <span className="font-semibold text-ink">Question {n}</span>
        <span className="tabular-nums">{formatMarks(item.marks, item.negative_marks)}</span>
        {item.type === 'multiple' ? <span>· Select all that apply</span> : null}
      </div>
      <RichText mediaUrls={media} className="text-base">
        {item.stem}
      </RichText>
      {item.stem_ta ? (
        <RichText lang="ta" mediaUrls={media} className="text-ink-2">
          {item.stem_ta}
        </RichText>
      ) : null}
      {item.type === 'numeric' ? (
        <label className="flex max-w-[240px] flex-col gap-1 text-sm">
          Your answer
          <input
            disabled
            className="min-h-10 rounded-[8px] border border-line bg-sunk px-3"
            placeholder="A number"
          />
        </label>
      ) : (
        <ol className="flex flex-col gap-2">
          {item.options.map((o, k) => (
            <li key={o.id} className="flex items-start gap-3 rounded-[8px] border border-line px-3 py-2">
              <span className="grid size-6 shrink-0 place-items-center rounded-full border border-line text-xs font-semibold">
                {LETTERS[k]}
              </span>
              <span className="flex flex-col">
                <RichText inline mediaUrls={media}>
                  {o.text}
                </RichText>
                {o.text_ta && o.text_ta !== o.text ? (
                  <RichText inline lang="ta" mediaUrls={media} className="text-ink-2">
                    {o.text_ta}
                  </RichText>
                ) : null}
              </span>
            </li>
          ))}
          {notKnown && item.type === 'single' ? (
            <li className="flex items-start gap-3 rounded-[8px] border border-dashed border-line px-3 py-2 text-ink-2">
              <span className="grid size-6 shrink-0 place-items-center rounded-full border border-line text-xs font-semibold">
                E
              </span>
              Answer not known
            </li>
          ) : null}
        </ol>
      )}
    </article>
  );
}
