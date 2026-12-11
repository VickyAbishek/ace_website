'use client';

import { useState } from 'react';
import {
  buttonClass,
  chipClass,
  inputBaseClass,
  inputClass,
  labelClass,
  panelClass,
  tableClass,
} from '@/components/ui/styles';
import { formatDate } from '@/lib/format';
import { TYPE_LABEL } from '@/lib/questions/payload';
import type { Taxonomy } from '@/lib/questions/queries';
import {
  MAX_SECTIONS,
  addQuestions,
  effectiveMarks,
  emptySection,
  formatMarks,
  moveItem,
  parseMarksInput,
  questionIdsIn,
  removeItem,
  removeSection,
  updateItem,
  updateSection,
  type Marking,
  type QuestionBrief,
  type SectionDraft,
} from '@/lib/tests/draft';
import { BankPicker, SmartPick } from './question-pickers';

interface Props {
  testId: string;
  sections: SectionDraft[];
  marking: Marking;
  taxonomy: Taxonomy;
  onChange: (s: SectionDraft[]) => void;
}

/** Step 2: sections, the questions in each, their order and any per-question marks (PLAN §8.5). */
export function QuestionsStep({ testId, sections, marking, taxonomy, onChange }: Props) {
  const [activeKey, setActiveKey] = useState(sections[0]?.key ?? '');
  const [panel, setPanel] = useState<'smart' | 'bank'>('smart');
  const active = sections.find((s) => s.key === activeKey) ?? sections[0]!;
  const inTest = questionIdsIn(sections);

  const add = (briefs: QuestionBrief[]) => {
    const r = addQuestions(sections, active.key, briefs);
    onChange(r.sections);
    return r.added;
  };

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <div className={`${panelClass} flex flex-col`}>
        <div className="flex flex-wrap items-end gap-1 border-b border-line px-2.5 pt-2">
          <div role="tablist" aria-label="Sections" className="flex flex-wrap items-end gap-1">
            {sections.map((s) => (
              <button
                key={s.key}
                type="button"
                role="tab"
                aria-selected={s.key === active.key}
                onClick={() => setActiveKey(s.key)}
                className="-mb-px border-b-2 border-transparent px-3 py-2 text-sm font-semibold text-ink-3 hover:text-ink aria-selected:border-brand-700 aria-selected:text-ink"
              >
                {s.title || 'Untitled'}{' '}
                <span className="font-normal tabular-nums text-ink-3">
                  <span aria-hidden="true">· </span>
                  {s.items.length}
                </span>
              </button>
            ))}
          </div>
          {sections.length < MAX_SECTIONS ? (
            <button
              type="button"
              className="px-3 py-2 text-sm font-semibold text-info hover:underline"
              onClick={() => {
                const s = emptySection(sections.length + 1);
                onChange([...sections, s]);
                setActiveKey(s.key);
              }}
            >
              + Section
            </button>
          ) : null}
        </div>

        <div role="tabpanel" aria-label={active.title} className="flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-end gap-2">
            <label className="min-w-[200px] flex-1">
              <span className={labelClass}>Section title</span>
              <input
                className={inputClass}
                value={active.title}
                maxLength={120}
                onChange={(e) => onChange(updateSection(sections, active.key, { title: e.target.value }))}
              />
            </label>
            {sections.length > 1 ? (
              <button
                type="button"
                className={buttonClass('ghost', 'md')}
                onClick={() => {
                  onChange(removeSection(sections, active.key));
                  setActiveKey(sections.find((s) => s.key !== active.key)!.key);
                }}
              >
                Remove section
                {active.items.length === 1
                  ? ' and its question'
                  : active.items.length
                    ? ` and its ${active.items.length} questions`
                    : ''}
              </button>
            ) : null}
          </div>
          <label>
            <span className={labelClass}>Section instructions (optional)</span>
            <input
              className={inputClass}
              value={active.instructions}
              maxLength={2000}
              onChange={(e) =>
                onChange(updateSection(sections, active.key, { instructions: e.target.value }))
              }
            />
          </label>
          <ItemTable section={active} sections={sections} marking={marking} onChange={onChange} />
        </div>
      </div>

      <div className={`${panelClass} flex flex-col gap-3 p-4`}>
        <div role="tablist" aria-label="Add questions" className="flex gap-1">
          {(['smart', 'bank'] as const).map((p) => (
            <button
              key={p}
              type="button"
              role="tab"
              aria-selected={panel === p}
              onClick={() => setPanel(p)}
              className={buttonClass(panel === p ? 'ink' : 'ghost', 'sm')}
            >
              {p === 'smart' ? 'Smart pick' : 'Pick by hand'}
            </button>
          ))}
        </div>
        {panel === 'smart' ? (
          <SmartPick
            testId={testId}
            taxonomy={taxonomy}
            sectionTitle={active.title}
            exclude={[...inTest]}
            onAdd={add}
          />
        ) : (
          <BankPicker taxonomy={taxonomy} sectionTitle={active.title} inTest={inTest} onAdd={add} />
        )}
      </div>
    </div>
  );
}

function ItemTable({
  section,
  sections,
  marking,
  onChange,
}: {
  section: SectionDraft;
  sections: SectionDraft[];
  marking: Marking;
  onChange: (s: SectionDraft[]) => void;
}) {
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  if (section.items.length === 0) {
    return (
      <p className="rounded-[8px] bg-sunk p-4 text-sm text-ink-2">
        No questions in this section yet. Use smart pick or pick by hand.
      </p>
    );
  }
  const move = (from: number, to: number) => onChange(moveItem(sections, section.key, from, to));

  return (
    <div className="relative overflow-x-auto">
      <table className={tableClass}>
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col">Question</th>
            <th scope="col">Marks (blank = default)</th>
            <th scope="col">
              <span className="sr-only">Order and remove</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {section.items.map((item, i) => {
            const q = item.question;
            const e = effectiveMarks(item, marking);
            return (
              <tr
                key={q.question_id}
                draggable
                onDragStart={() => setDragFrom(i)}
                onDragOver={(ev) => ev.preventDefault()}
                onDrop={() => {
                  if (dragFrom !== null) move(dragFrom, i);
                  setDragFrom(null);
                }}
                className={dragFrom === i ? 'opacity-50' : undefined}
              >
                <td className="cursor-grab tabular-nums text-ink-3" title="Drag to reorder">
                  {i + 1}
                </td>
                <td className="min-w-[220px]">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-ink-3">
                    <span className="font-semibold tabular-nums">Q-{q.number}</span>
                    <span>{TYPE_LABEL[q.type]}</span>
                    {q.topic ? <span>· {q.topic}</span> : null}
                    <span>· {q.last_used_at ? `used ${formatDate(q.last_used_at)}` : 'never used'}</span>
                    {q.archived ? <span className={chipClass('bad')}>Archived</span> : null}
                    {q.current_version_no > q.version_no ? (
                      <span className={chipClass('info')}>Edited since</span>
                    ) : null}
                  </div>
                  <div className="line-clamp-2 text-sm">{q.stem}</div>
                </td>
                <td>
                  <div className="flex items-center gap-1">
                    <MarksInput
                      label={`Marks for Q-${q.number}`}
                      value={item.marks}
                      placeholder={String(marking.default_marks)}
                      onChange={(v) => onChange(updateItem(sections, section.key, i, { marks: v }))}
                    />
                    <span aria-hidden="true" className="whitespace-nowrap text-ink-3">
                      / −
                    </span>
                    <MarksInput
                      label={`Negative marks for Q-${q.number}`}
                      value={item.negative_marks}
                      placeholder={String(marking.default_negative)}
                      onChange={(v) => onChange(updateItem(sections, section.key, i, { negative_marks: v }))}
                    />
                  </div>
                  {e.overridden ? (
                    <div className="text-xs text-ink-3">{formatMarks(e.marks, e.negative)}</div>
                  ) : null}
                </td>
                <td>
                  <div className="flex gap-0.5">
                    <button
                      type="button"
                      className={buttonClass('ghost', 'sm', 'px-2')}
                      disabled={i === 0}
                      aria-label={`Move Q-${q.number} up`}
                      onClick={() => move(i, i - 1)}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className={buttonClass('ghost', 'sm', 'px-2')}
                      disabled={i === section.items.length - 1}
                      aria-label={`Move Q-${q.number} down`}
                      onClick={() => move(i, i + 1)}
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className={buttonClass('ghost', 'sm', 'px-2')}
                      aria-label={`Remove Q-${q.number}`}
                      onClick={() => onChange(removeItem(sections, section.key, i))}
                    >
                      ✕
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** A small marks box: blank means "use the test default"; invalid text is kept and flagged until fixed. */
function MarksInput({
  label,
  value,
  placeholder,
  onChange,
}: {
  label: string;
  value: number | null;
  placeholder: string;
  onChange: (v: number | null) => void;
}) {
  const [text, setText] = useState(value === null ? '' : String(value));
  const parsed = parseMarksInput(text);
  return (
    <input
      aria-label={label}
      inputMode="decimal"
      className={`${inputBaseClass} w-14 px-2 tabular-nums`}
      value={text}
      placeholder={placeholder}
      aria-invalid={Number.isNaN(parsed) || undefined}
      onChange={(e) => {
        setText(e.target.value);
        const v = parseMarksInput(e.target.value);
        if (!Number.isNaN(v)) onChange(v);
      }}
    />
  );
}
