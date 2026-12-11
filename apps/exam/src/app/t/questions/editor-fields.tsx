'use client';

import { useId, useRef } from 'react';
import { buttonClass, inputClass, labelClass } from '@/components/ui/styles';
import { MAX_OPTIONS, MIN_OPTIONS, type OptionInput, type QuestionType } from '@/lib/questions/payload';

/** Markdown snippets the toolbar inserts around the selection. */
const SNIPPETS = {
  bold: ['**', '**', 'bold text'],
  italic: ['_', '_', 'italic text'],
  maths: ['$', '$', 'x^2'],
  table: ['\n| Column 1 | Column 2 |\n| --- | --- |\n| ', ' |  |\n', 'value'],
} as const;
type Snippet = keyof typeof SNIPPETS;

export function insertAround(
  value: string,
  start: number,
  end: number,
  snippet: Snippet,
): { value: string; cursor: [number, number] } {
  const [before, after, placeholder] = SNIPPETS[snippet];
  const selected = value.slice(start, end) || placeholder;
  const next = value.slice(0, start) + before + selected + after + value.slice(end);
  const from = start + before.length;
  return { value: next, cursor: [from, from + selected.length] };
}

interface MarkdownFieldProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  lang: 'en' | 'ta';
  placeholder?: string;
  rows?: number;
  error?: string;
  onImage?: () => Promise<string | null>;
  disabled?: boolean;
}

/** A markdown textarea with a small toolbar (bold, italic, maths, table, image). */
export function MarkdownField({
  label,
  value,
  onChange,
  lang,
  placeholder,
  rows = 4,
  error,
  onImage,
  disabled,
}: MarkdownFieldProps) {
  const id = useId();
  const ref = useRef<HTMLTextAreaElement>(null);

  function apply(snippet: Snippet) {
    const el = ref.current;
    if (!el) return;
    const { value: next, cursor } = insertAround(value, el.selectionStart, el.selectionEnd, snippet);
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(cursor[0], cursor[1]);
    });
  }

  async function image() {
    const el = ref.current;
    const markdown = await onImage?.();
    if (!markdown || !el) return;
    const at = el.selectionEnd;
    onChange(`${value.slice(0, at)}${markdown}${value.slice(at)}`);
  }

  const tool = buttonClass('ghost', 'sm', 'min-h-8 px-2.5');
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <div className="overflow-hidden rounded-[8px] border border-line has-[textarea:focus-visible]:shadow-[var(--ace-focus-ring)] has-[[aria-invalid=true]]:border-bad">
        <div
          role="toolbar"
          aria-label={`${label}: formatting`}
          className="flex flex-wrap gap-0.5 border-b border-line-2 bg-sunk px-1 py-0.5"
        >
          <button type="button" className={tool} onClick={() => apply('bold')} disabled={disabled}>
            <b>B</b>
            <span className="sr-only">Bold</span>
          </button>
          <button type="button" className={tool} onClick={() => apply('italic')} disabled={disabled}>
            <i>I</i>
            <span className="sr-only">Italic</span>
          </button>
          <button type="button" className={tool} onClick={() => apply('maths')} disabled={disabled}>
            ∑ Maths
          </button>
          <button type="button" className={tool} onClick={() => apply('table')} disabled={disabled}>
            Table
          </button>
          {onImage ? (
            <button type="button" className={tool} onClick={image} disabled={disabled}>
              Image
            </button>
          ) : null}
        </div>
        <textarea
          ref={ref}
          id={id}
          lang={lang}
          rows={rows}
          value={value}
          disabled={disabled}
          placeholder={placeholder}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-err` : undefined}
          onChange={(e) => onChange(e.target.value)}
          className={`block w-full resize-y bg-surface px-3 py-2.5 text-[15px] leading-relaxed outline-none ${lang === 'ta' ? 'font-tamil' : ''}`}
        />
      </div>
      {error ? (
        <p id={`${id}-err`} className="mt-1 text-[12.5px] text-bad">
          {error}
        </p>
      ) : null}
    </div>
  );
}

interface OptionsEditorProps {
  type: QuestionType;
  options: OptionInput[];
  lang: 'en' | 'ta';
  onChange: (options: OptionInput[]) => void;
  error?: string;
  disabled?: boolean;
}

const LETTER = 'ABCDEF';

/** Options with the answer bubbles: shade the correct one (single) or ones (multiple). */
export function OptionsEditor({ type, options, lang, onChange, error, disabled }: OptionsEditorProps) {
  const groupId = useId();
  const update = (i: number, patch: Partial<OptionInput>) =>
    onChange(options.map((o, j) => (j === i ? { ...o, ...patch } : o)));
  const mark = (i: number) =>
    onChange(
      options.map((o, j) =>
        type === 'single' ? { ...o, correct: j === i } : j === i ? { ...o, correct: !o.correct } : o,
      ),
    );

  return (
    <fieldset aria-describedby={error ? `${groupId}-err` : undefined} disabled={disabled}>
      <legend className={labelClass}>
        Options: {type === 'single' ? 'shade the correct answer' : 'shade every correct answer'}
        {lang === 'ta' ? ' (Tamil text; blank shows the English)' : ''}
      </legend>
      <div className="flex flex-col gap-2">
        {options.map((o, i) => (
          <div key={i} className="flex items-center gap-2.5">
            <button
              type="button"
              role={type === 'single' ? 'radio' : 'checkbox'}
              aria-checked={o.correct}
              aria-label={`Option ${LETTER[i]} is correct`}
              onClick={() => mark(i)}
              className={
                'grid size-8 shrink-0 place-items-center rounded-full border-2 text-[13px] font-bold transition-colors ' +
                (o.correct
                  ? 'border-ok bg-ok text-white'
                  : 'border-line bg-surface text-ink-3 hover:border-ink-3')
              }
            >
              {LETTER[i]}
            </button>
            <label className="sr-only" htmlFor={`${groupId}-${i}`}>
              {`Option ${LETTER[i]}${lang === 'ta' ? ' in Tamil' : ''}`}
            </label>
            <input
              id={`${groupId}-${i}`}
              lang={lang}
              value={(lang === 'ta' ? o.text_ta : o.text) ?? ''}
              placeholder={lang === 'ta' ? o.text || 'Tamil text' : `Option ${LETTER[i]}`}
              onChange={(e) =>
                update(i, lang === 'ta' ? { text_ta: e.target.value } : { text: e.target.value })
              }
              className={`${inputClass} ${o.correct ? 'border-ok' : ''} ${lang === 'ta' ? 'font-tamil' : ''}`}
            />
            {o.correct ? (
              <span className="rounded-full bg-ok-50 px-2 py-0.5 text-xs font-semibold text-ok">Key</span>
            ) : null}
            {lang === 'en' && options.length > MIN_OPTIONS ? (
              <button
                type="button"
                className={buttonClass('ghost', 'sm', 'px-2')}
                onClick={() => onChange(options.filter((_, j) => j !== i))}
                aria-label={`Remove option ${LETTER[i]}`}
              >
                ✕
              </button>
            ) : null}
          </div>
        ))}
        {lang === 'en' && options.length < MAX_OPTIONS ? (
          <button
            type="button"
            className="inline-flex min-h-8 items-center self-start text-[13px] font-semibold text-info"
            onClick={() => onChange([...options, { text: '', text_ta: null, correct: false }])}
          >
            Add option (up to {MAX_OPTIONS})
          </button>
        ) : null}
      </div>
      {error ? (
        <p id={`${groupId}-err`} className="mt-1 text-[12.5px] text-bad">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

interface NumericEditorProps {
  min: string;
  max: string;
  onChange: (min: string, max: string) => void;
  error?: string;
  disabled?: boolean;
}

/** The accepted answer: one number, or a range for rounding (e.g. 3.14 to 3.15). */
export function NumericEditor({ min, max, onChange, error, disabled }: NumericEditorProps) {
  const id = useId();
  return (
    <fieldset disabled={disabled}>
      <legend className={labelClass}>Correct answer: one number, or a range that accepts rounding</legend>
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={`${id}-min`} className="text-sm text-ink-3">
          From
        </label>
        <input
          id={`${id}-min`}
          inputMode="decimal"
          value={min}
          onChange={(e) => onChange(e.target.value, max)}
          className={`${inputClass} w-32`}
          aria-invalid={error ? true : undefined}
        />
        <label htmlFor={`${id}-max`} className="text-sm text-ink-3">
          to
        </label>
        <input
          id={`${id}-max`}
          inputMode="decimal"
          value={max}
          onChange={(e) => onChange(min, e.target.value)}
          className={`${inputClass} w-32`}
          placeholder="same"
          aria-invalid={error ? true : undefined}
        />
      </div>
      {error ? (
        <p className="mt-1 text-[12.5px] text-bad">{error}</p>
      ) : (
        <p className="mt-1 text-xs text-ink-3">
          Leave “to” blank for an exact answer. Use a dot for decimals.
        </p>
      )}
    </fieldset>
  );
}
