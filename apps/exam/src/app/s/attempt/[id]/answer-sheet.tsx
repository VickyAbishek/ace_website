'use client';

import {
  type Answer,
  type ItemState,
  type PaperItem,
  type PaperSection,
  STATE_LABEL,
  itemState,
  summarise,
} from '@/lib/attempt/answers';

/** Shape as well as colour, so the states read without colour (PLAN §8.8). */
const CELL: Record<ItemState, string> = {
  not_visited: 'border-2 border-dashed border-ink-4 bg-surface text-ink-3',
  not_answered: 'border-2 border-ink-3 bg-surface text-ink',
  answered: 'border-2 border-ink bg-ink text-white',
  marked: 'border-2 border-flag bg-surface text-ink',
  answered_marked: 'border-2 border-ink bg-ink text-white',
};
const FLAGGED: ReadonlySet<ItemState> = new Set(['marked', 'answered_marked']);

interface Props {
  items: readonly PaperItem[];
  sections: readonly PaperSection[];
  answers: Readonly<Record<string, Answer>>;
  visited: ReadonlySet<string>;
  current: number;
  onGo: (index: number) => void;
  onFirst: (kind: 'unanswered' | 'marked') => void;
}

/** The answer sheet: one cell per question, grouped by section, with the counts and two jumps. */
export function AnswerSheet({ items, sections, answers, visited, current, onGo, onFirst }: Props) {
  const counts = summarise(items, answers, visited);
  const bySection = sections
    .map((s) => ({ s, idx: items.flatMap((it, i) => (it.section_id === s.id ? [i] : [])) }))
    .filter((g) => g.idx.length > 0);

  return (
    <div className="flex flex-col gap-4">
      {bySection.map(({ s, idx }) => (
        <div key={s.id} role="group" aria-label={s.title} className="flex flex-col gap-2">
          {bySection.length > 1 ? <h3 className="text-xs font-semibold text-ink-3">{s.title}</h3> : null}
          <ol className="grid grid-cols-[repeat(auto-fill,minmax(44px,1fr))] gap-1.5">
            {idx.map((i) => {
              const it = items[i];
              if (!it) return null;
              const st = itemState(answers[it.id], visited.has(it.id));
              return (
                <li key={it.id}>
                  <button
                    type="button"
                    onClick={() => onGo(i)}
                    aria-current={i === current ? 'step' : undefined}
                    aria-label={`Question ${i + 1}, ${STATE_LABEL[st].toLowerCase()}`}
                    data-state={st}
                    className={`relative grid size-11 place-items-center rounded-full text-sm font-semibold tabular-nums ${CELL[st]} aria-[current=step]:outline-2 aria-[current=step]:outline-offset-2 aria-[current=step]:outline-brand-700`}
                  >
                    {i + 1}
                    {FLAGGED.has(st) ? (
                      <span
                        aria-hidden="true"
                        className="absolute -top-0.5 -right-0.5 size-3 rounded-full border-2 border-surface bg-flag"
                      />
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      ))}

      <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 border-t border-line-2 pt-3 text-xs text-ink-2">
        {(Object.keys(STATE_LABEL) as ItemState[]).map((k) => (
          <div key={k} className="flex items-center gap-2">
            <span aria-hidden="true" className={`relative size-4 shrink-0 rounded-full ${CELL[k]}`}>
              {FLAGGED.has(k) ? (
                <span className="absolute -top-1 -right-1 size-2 rounded-full bg-flag" />
              ) : null}
            </span>
            <dt className="sr-only">{STATE_LABEL[k]}</dt>
            <dd>
              <span className="font-semibold tabular-nums">{counts[k]}</span> {STATE_LABEL[k]}
            </dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="min-h-11 rounded-md border border-line px-3 text-sm font-semibold"
          onClick={() => onFirst('unanswered')}
        >
          First unanswered
        </button>
        <button
          type="button"
          className="min-h-11 rounded-md border border-line px-3 text-sm font-semibold"
          onClick={() => onFirst('marked')}
        >
          First marked
        </button>
      </div>
    </div>
  );
}
