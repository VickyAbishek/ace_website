'use client';

import { useId } from 'react';
import { RichText } from '@/components/content/rich-text';
import { inputBaseClass } from '@/components/ui/styles';
import type { Answer, PaperItem } from '@/lib/attempt/answers';
import { formatMarks } from '@/lib/tests/draft';

export type Lang = 'en' | 'ta';

const LETTERS = 'ABCDEF';
export const NOT_KNOWN_LETTER = 'E';

interface Props {
  item: PaperItem;
  number: number;
  sectionTitle: string | null;
  answer: Answer;
  lang: Lang;
  onLang: (l: Lang) => void;
  notKnownOption: boolean;
  blankPenalty: number;
  rejection: string | undefined;
  media: Readonly<Record<string, string>>;
  onChange: (next: Answer) => void;
}

/** One question: stem, options as bubbles (or a number box), and "Answer not known" last when the test has it. */
export function QuestionPanel(p: Props) {
  const { item, answer, lang } = p;
  const groupId = useId();
  const hasTamil = Boolean(item.stem_ta) || item.options.some((o) => o.text_ta);
  const showTa = lang === 'ta' && hasTamil;
  const stem = showTa && item.stem_ta ? item.stem_ta : item.stem;
  const withNotKnown = p.notKnownOption && item.type === 'single';

  const pick = (optionId: string) => {
    if (item.type === 'multiple') {
      const has = answer.selected.includes(optionId);
      const selected = has ? answer.selected.filter((s) => s !== optionId) : [...answer.selected, optionId];
      p.onChange({ ...answer, selected, notKnown: false });
    } else {
      p.onChange({ ...answer, selected: [optionId], notKnown: false });
    }
  };

  return (
    <section aria-labelledby={`${groupId}-h`} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 id={`${groupId}-h`} className="text-sm font-bold">
          Question {p.number}
        </h2>
        <span className="text-xs text-ink-3 tabular-nums">
          {formatMarks(item.marks, item.negative_marks)}
          {p.blankPenalty > 0 ? ` · blank −${Number(p.blankPenalty)}` : ''}
          {p.sectionTitle ? ` · ${p.sectionTitle}` : ''}
          {item.type === 'multiple' ? ' · select all that apply' : ''}
        </span>
        <span className="flex-1" />
        {hasTamil ? (
          <div
            role="group"
            aria-label="Question language"
            className="flex rounded-full border border-line p-0.5 text-xs font-semibold"
          >
            {(['en', 'ta'] as const).map((l) => (
              <button
                key={l}
                type="button"
                aria-pressed={lang === l}
                onClick={() => p.onLang(l)}
                className="min-h-9 rounded-full px-3 text-ink-3 aria-pressed:bg-ink aria-pressed:text-white"
              >
                {l === 'en' ? 'English' : 'தமிழ்'}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div lang={showTa && item.stem_ta ? 'ta' : undefined} className="text-[17px] leading-relaxed">
        <RichText mediaUrls={p.media}>{stem}</RichText>
      </div>

      {item.type === 'numeric' ? (
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Your answer
          <input
            className={`${inputBaseClass} w-full max-w-[240px] text-base tabular-nums`}
            inputMode="decimal"
            autoComplete="off"
            placeholder="A number, like 12 or -2.5"
            value={answer.numeric ?? ''}
            aria-invalid={p.rejection ? true : undefined}
            aria-describedby={p.rejection ? `${groupId}-err` : undefined}
            onChange={(e) =>
              p.onChange({ ...answer, numeric: e.target.value, selected: [], notKnown: false })
            }
          />
        </label>
      ) : (
        <fieldset
          className="flex flex-col gap-2"
          aria-describedby={p.rejection ? `${groupId}-err` : undefined}
        >
          <legend className="sr-only">
            {item.type === 'multiple' ? 'Choose all the correct options' : 'Choose one option'}
          </legend>
          {item.options.map((o, i) => {
            const text = showTa && o.text_ta ? o.text_ta : o.text;
            return (
              <Bubble
                key={o.id}
                name={groupId}
                type={item.type === 'multiple' ? 'checkbox' : 'radio'}
                letter={LETTERS[i] ?? '?'}
                checked={answer.selected.includes(o.id)}
                onChange={() => pick(o.id)}
                lang={showTa && o.text_ta ? 'ta' : undefined}
              >
                <RichText inline mediaUrls={p.media}>
                  {text}
                </RichText>
              </Bubble>
            );
          })}
          {withNotKnown ? (
            <Bubble
              name={groupId}
              type="radio"
              letter={NOT_KNOWN_LETTER}
              checked={answer.notKnown}
              onChange={() => p.onChange({ ...answer, selected: [], numeric: null, notKnown: true })}
            >
              Answer not known <span lang="ta">/ விடை தெரியவில்லை</span>
            </Bubble>
          ) : null}
        </fieldset>
      )}
      {p.rejection ? (
        <p id={`${groupId}-err`} role="alert" className="text-sm font-medium text-bad">
          {p.rejection}
        </p>
      ) : null}
    </section>
  );
}

function Bubble({
  name,
  type,
  letter,
  checked,
  onChange,
  lang,
  children,
}: {
  name: string;
  type: 'radio' | 'checkbox';
  letter: string;
  checked: boolean;
  onChange: () => void;
  lang?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-md border border-line bg-surface px-3 py-2 has-checked:border-ink has-checked:bg-sunk has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-700">
      <input type={type} name={name} checked={checked} onChange={onChange} className="peer sr-only" />
      <span
        aria-hidden="true"
        className="grid size-8 shrink-0 place-items-center rounded-full border-2 border-ink-3 text-xs font-bold text-ink-2 peer-checked:border-ink peer-checked:bg-ink peer-checked:text-white"
      >
        {letter}
      </span>
      <span className="sr-only">Option {letter}:</span>
      <span lang={lang} className="min-w-0 flex-1 text-[15px]">
        {children}
      </span>
    </label>
  );
}
