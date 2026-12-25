import { RichText } from '@/components/content/rich-text';
import { chipClass, panelClass } from '@/components/ui/styles';
import type { ReviewItem } from '@/lib/attempt/queries';
import { OUTCOME, formatDuration, formatMarksAwarded, formatScore, outcomeOf } from '@/lib/results/format';

const LETTERS = 'ABCDEF';

/** The per-question review (PLAN §8.8): your answer, the correct one, the marks and the explanation. */
export function ReviewList({ items, media }: { items: ReviewItem[]; media: Record<string, string> }) {
  return (
    <section className="flex flex-col gap-3" aria-labelledby="review-h">
      <h2 id="review-h" className="font-serif text-xl font-bold">
        Answers and explanations
      </h2>
      <ol className="flex flex-col gap-3">
        {items.map((item) => (
          <ReviewCard key={item.item_id} item={item} media={media} />
        ))}
      </ol>
    </section>
  );
}

function ReviewCard({ item, media }: { item: ReviewItem; media: Record<string, string> }) {
  const outcome = OUTCOME[outcomeOf(item)];
  const chosen = new Set(item.answer.selected ?? []);
  const correct = new Set(item.key.correct_option_ids ?? []);
  return (
    <li className={`${panelClass} flex flex-col gap-3 p-[18px]`} aria-labelledby={`rq-${item.number}`}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 id={`rq-${item.number}`} className="font-semibold">
          Question {item.number}
        </h3>
        <span className={chipClass(outcome.tone)}>{outcome.label}</span>
        <span className="ml-auto text-sm font-semibold tabular-nums">
          {formatMarksAwarded(item.marks_awarded)}{' '}
          <span className="font-normal text-ink-3">of {formatScore(item.marks)}</span>
        </span>
      </div>
      <RichText mediaUrls={media}>{item.stem}</RichText>
      {item.stem_ta ? (
        <RichText mediaUrls={media} lang="ta" className="text-ink-2">
          {item.stem_ta}
        </RichText>
      ) : null}

      {item.type === 'numeric' ? (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-ink-2">Your answer</dt>
          <dd className="font-semibold tabular-nums">{item.answer.numeric ?? 'Not answered'}</dd>
          <dt className="text-ink-2">Accepted</dt>
          <dd className="font-semibold tabular-nums">
            {item.key.numeric_min === item.key.numeric_max
              ? formatScore(item.key.numeric_min)
              : `${formatScore(item.key.numeric_min)} to ${formatScore(item.key.numeric_max)}`}
          </dd>
        </dl>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {item.options.map((o, i) => {
            const isKey = correct.has(o.id);
            const mine = chosen.has(o.id);
            return (
              <li
                key={o.id}
                className={`flex items-start gap-3 rounded-md border px-3 py-2 text-sm ${
                  isKey ? 'border-ok bg-ok-50' : mine ? 'border-bad bg-bad-50' : 'border-line'
                }`}
              >
                <span aria-hidden="true" className="font-semibold">
                  {LETTERS[i]}
                </span>
                <span className="flex-1">
                  <RichText inline mediaUrls={media}>
                    {o.text}
                  </RichText>
                  {o.text_ta && o.text_ta !== o.text ? (
                    <RichText inline mediaUrls={media} lang="ta" className="block text-ink-2">
                      {o.text_ta}
                    </RichText>
                  ) : null}
                </span>
                <span className="text-xs font-semibold">
                  {[mine ? 'Your answer' : null, isKey ? 'Correct answer' : null].filter(Boolean).join(' · ')}
                </span>
              </li>
            );
          })}
          {item.answer.not_known ? (
            <li className="rounded-md border border-line px-3 py-2 text-sm">
              <span className="font-semibold">E</span> Answer not known{' '}
              <span className="text-xs font-semibold">· Your answer</span>
            </li>
          ) : null}
        </ul>
      )}

      {item.explanation || item.explanation_ta ? (
        <div className="rounded-md bg-mist p-3 text-sm">
          <p className="mb-1 font-semibold">Explanation</p>
          <RichText mediaUrls={media}>{item.explanation}</RichText>
          {item.explanation_ta && item.explanation_ta !== item.explanation ? (
            <RichText mediaUrls={media} lang="ta" className="mt-2 text-ink-2">
              {item.explanation_ta}
            </RichText>
          ) : null}
        </div>
      ) : null}
      <p className="text-xs text-ink-3">Time on this question: {formatDuration(item.time_ms)}</p>
    </li>
  );
}
