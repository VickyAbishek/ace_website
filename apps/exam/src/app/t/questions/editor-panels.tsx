'use client';

import { useId, useState } from 'react';
import { RichText } from '@/components/content/rich-text';
import { inputClass, labelClass, panelClass, selectClass } from '@/components/ui/styles';
import { DIFFICULTY_LABEL, type QuestionPayload } from '@/lib/questions/payload';
import type { Taxonomy } from '@/lib/questions/queries';

const LETTER = 'ABCDEF';
const pick = (ta: string | null | undefined, en: string | null | undefined, lang: 'en' | 'ta') =>
  lang === 'ta' && ta?.trim() ? ta : (en ?? '');

/** "Preview, as students see it" (QB-15): Tamil falls back to English per field, exactly as students will see it. */
export function QuestionPreview({ q, mediaUrls }: { q: QuestionPayload; mediaUrls: Record<string, string> }) {
  const [lang, setLang] = useState<'en' | 'ta'>('en');
  const tamilFor = (ta: string | null | undefined) => (lang === 'ta' && ta?.trim() ? 'ta' : 'en');
  return (
    <section className={`${panelClass} flex flex-col gap-3 p-[18px]`} aria-labelledby="preview-h">
      <div className="flex items-center gap-2">
        <h2 id="preview-h" className="text-base font-semibold">
          Preview, as students see it
        </h2>
        <span className="flex-1" />
        <LangSwitch value={lang} onChange={setLang} label="Preview language" short />
      </div>
      <RichText lang={tamilFor(q.stem_ta)} mediaUrls={mediaUrls} className="text-base">
        {pick(q.stem_ta, q.stem, lang) || '_The question text appears here._'}
      </RichText>
      {q.type === 'numeric' ? (
        <div className="rounded-[8px] border border-line px-3 py-2.5 text-sm text-ink-3">
          Students type a number here.
        </div>
      ) : (
        <ol className="flex flex-col gap-2" aria-label="Options">
          {(q.options ?? []).map((o, i) => (
            <li key={i} className="flex items-start gap-2.5 rounded-[8px] border border-line px-3 py-2">
              <span
                aria-hidden="true"
                className="grid size-6 shrink-0 place-items-center rounded-full border-2 border-line text-xs font-bold text-ink-3"
              >
                {LETTER[i]}
              </span>
              <RichText inline lang={tamilFor(o.text_ta)} mediaUrls={mediaUrls}>
                {pick(o.text_ta, o.text, lang) || '…'}
              </RichText>
            </li>
          ))}
        </ol>
      )}
      <p className="text-xs text-ink-3">
        {q.fixed_option_order
          ? 'Options keep this order for every student.'
          : 'Options are shuffled for each student.'}{' '}
        The key is never sent to the student&apos;s browser.
      </p>
      {q.explanation ? (
        <div className="border-t border-line-2 pt-3">
          <p className="mb-1 text-xs font-semibold text-ink-3">
            Explanation (shown after results are released)
          </p>
          <RichText lang={tamilFor(q.explanation_ta)} mediaUrls={mediaUrls} className="text-sm">
            {pick(q.explanation_ta, q.explanation, lang)}
          </RichText>
        </div>
      ) : null}
    </section>
  );
}

export function LangSwitch({
  value,
  onChange,
  label,
  short = false,
  tamilNote,
}: {
  value: 'en' | 'ta';
  onChange: (v: 'en' | 'ta') => void;
  label: string;
  short?: boolean;
  tamilNote?: string;
}) {
  const seg =
    'min-h-8 rounded-[6px] px-3 text-[13px] font-semibold text-ink-3 aria-pressed:bg-surface aria-pressed:text-ink aria-pressed:shadow-sm';
  return (
    <div role="group" aria-label={label} className="inline-flex gap-0.5 rounded-[8px] bg-sunk p-0.5">
      <button type="button" aria-pressed={value === 'en'} onClick={() => onChange('en')} className={seg}>
        {short ? 'EN' : 'English'}
      </button>
      <button
        type="button"
        aria-pressed={value === 'ta'}
        onClick={() => onChange('ta')}
        className={`${seg} font-tamil`}
        lang="ta"
      >
        {short ? 'த' : 'தமிழ்'}
        {tamilNote ? (
          <span className="ml-1 font-sans font-normal" lang="en">
            · {tamilNote}
          </span>
        ) : null}
        {short ? (
          <span className="sr-only" lang="en">
            Tamil
          </span>
        ) : null}
      </button>
    </div>
  );
}

interface SyllabusProps {
  q: QuestionPayload;
  taxonomy: Taxonomy;
  onChange: (patch: Partial<QuestionPayload>) => void;
  errors: Record<string, string>;
  disabled?: boolean;
}

export function SyllabusPanel({ q, taxonomy, onChange, errors, disabled }: SyllabusProps) {
  const id = useId();
  const topics = taxonomy.topics.filter((t) => t.subject_id === q.subject_id);
  const categories = new Set(q.category_ids ?? []);
  return (
    <fieldset className={`${panelClass} grid gap-3 p-[18px] sm:grid-cols-2`} disabled={disabled}>
      <legend className="sr-only">Syllabus and tags</legend>
      <div>
        <label htmlFor={`${id}-s`} className={labelClass}>
          Subject
        </label>
        <select
          id={`${id}-s`}
          value={q.subject_id}
          onChange={(e) => onChange({ subject_id: e.target.value, topic_id: null })}
          className={selectClass}
          aria-invalid={errors.subject_id ? true : undefined}
        >
          <option value="">Choose…</option>
          {taxonomy.subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        {errors.subject_id ? <p className="mt-1 text-[12.5px] text-bad">{errors.subject_id}</p> : null}
      </div>
      <div>
        <label htmlFor={`${id}-t`} className={labelClass}>
          Topic
        </label>
        <select
          id={`${id}-t`}
          value={q.topic_id ?? ''}
          onChange={(e) => onChange({ topic_id: e.target.value || null })}
          className={selectClass}
          disabled={!q.subject_id || disabled}
        >
          <option value="">{topics.length ? 'None' : 'No topics in this subject'}</option>
          {topics.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor={`${id}-d`} className={labelClass}>
          Difficulty
        </label>
        <select
          id={`${id}-d`}
          value={q.difficulty ?? ''}
          onChange={(e) => onChange({ difficulty: e.target.value ? Number(e.target.value) : null })}
          className={selectClass}
        >
          <option value="">Not set</option>
          {Object.entries(DIFFICULTY_LABEL).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor={`${id}-tags`} className={labelClass}>
          Tags, separated by commas
        </label>
        <input
          id={`${id}-tags`}
          defaultValue={(q.tags ?? []).join(', ')}
          onBlur={(e) =>
            onChange({
              tags: [
                ...new Set(
                  e.target.value
                    .split(',')
                    .map((t) => t.trim())
                    .filter(Boolean),
                ),
              ],
            })
          }
          placeholder="PYQ 2023, Quadratics"
          className={inputClass}
        />
      </div>
      <fieldset className="sm:col-span-2">
        <legend className={labelClass}>Exam categories</legend>
        <div className="flex flex-wrap gap-1.5">
          {taxonomy.categories.map((c) => (
            <label
              key={c.id}
              className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full border border-line px-2.5 text-[12.5px] font-semibold has-checked:border-info has-checked:bg-info-50 has-checked:text-info has-focus-visible:shadow-[var(--ace-focus-ring)]"
            >
              <input
                type="checkbox"
                className="sr-only"
                checked={categories.has(c.id)}
                onChange={(e) =>
                  onChange({
                    category_ids: e.target.checked
                      ? [...categories, c.id]
                      : [...categories].filter((x) => x !== c.id),
                  })
                }
              />
              {c.short_name ?? c.name}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex items-center gap-2 text-sm sm:col-span-2">
        <input
          type="checkbox"
          checked={Boolean(q.fixed_option_order)}
          onChange={(e) => onChange({ fixed_option_order: e.target.checked })}
        />
        Keep the options in this order (for “All of the above”)
      </label>
    </fieldset>
  );
}
