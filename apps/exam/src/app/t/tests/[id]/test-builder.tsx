'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useBusyAction } from '@/lib/ui/use-busy-action';
import { Alert } from '@/components/ui/alert';
import { buttonClass, chipClass } from '@/components/ui/styles';
import type { Taxonomy } from '@/lib/questions/queries';
import {
  formatMarks,
  newSectionKey,
  sectionsPayload,
  totals,
  type DetailsInput,
  type Preset,
  type SectionDraft,
} from '@/lib/tests/draft';
import { STEPS, type BuilderStep } from '@/lib/tests/steps';
import { markingOf, rulesFormFrom, rulesFromForm, type RulesForm } from '@/lib/tests/forms';
import type { TestDetail } from '@/lib/tests/queries';
import { saveDraft, setAssignments } from '../actions';
import { AssignStep, type PersonPick } from './builder-assign';
import { DetailsStep } from './builder-details';
import { QuestionsStep } from './builder-questions';
import { ReviewStep } from './builder-review';
import { RulesStep } from './builder-rules';

interface Props {
  detail: TestDetail;
  step: BuilderStep;
  presets: Preset[];
  taxonomy: Taxonomy;
  batches: { id: string; name: string }[];
}

type Dirty = { details: boolean; rules: boolean; sections: boolean; assign: boolean };
const CLEAN: Dirty = { details: false, rules: false, sections: false, assign: false };

/**
 * The five-step builder (PLAN §8.5). It edits a local copy and saves only the parts that changed, when the
 * teacher moves to another step or presses Save. The server re-renders afterwards with fresh briefs and checklist.
 */
export function TestBuilder({ detail, step, presets, taxonomy, batches }: Props) {
  const router = useRouter();
  const t = detail.test;
  const [details, setDetails] = useState<DetailsInput>({
    title: t.title,
    description: t.description ?? '',
    instructions: t.instructions ?? '',
    category_id: t.category_id,
  });
  const [rules, setRules] = useState<RulesForm>(() => rulesFormFrom(t));
  const [sections, setSections] = useState<SectionDraft[]>(() =>
    detail.sections.map((s) => ({
      key: newSectionKey(),
      title: s.title,
      instructions: s.instructions ?? '',
      items: s.items.map((i) => ({ question: i.question, marks: i.marks, negative_marks: i.negative_marks })),
    })),
  );
  const [batchIds, setBatchIds] = useState<string[]>(detail.assignments.batches.map((b) => b.id));
  const [people, setPeople] = useState<PersonPick[]>(detail.assignments.people);
  const [dirty, setDirty] = useState<Dirty>(CLEAN);
  const [message, setMessage] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const { pending, run, isBusy } = useBusyAction<'save' | 'next' | 'step'>();

  const marking = markingOf(rules);
  const sum = totals(sections, marking);
  const anyDirty = Object.values(dirty).some(Boolean);
  const mark = (part: keyof Dirty) => setDirty((d) => ({ ...d, [part]: true }));

  /** Save what changed. Resolves to true when everything saved (or nothing needed saving). */
  async function save(): Promise<boolean> {
    const draft: Record<string, unknown> = {};
    if (dirty.details) draft.details = details;
    if (dirty.rules) {
      const r = rulesFromForm(rules);
      if (!r.ok) {
        setMessage({ tone: 'err', text: r.message });
        return false;
      }
      draft.rules = r.value;
    }
    if (dirty.sections) draft.sections = sectionsPayload(sections);
    if (Object.keys(draft).length > 0) {
      const res = await saveDraft(t.id, draft);
      if (!res.ok) {
        setMessage({ tone: 'err', text: res.message });
        return false;
      }
    }
    if (dirty.assign) {
      const res = await setAssignments(
        t.id,
        batchIds,
        people.map((p) => p.id),
      );
      if (!res.ok) {
        setMessage({ tone: 'err', text: res.message });
        return false;
      }
    }
    setDirty(CLEAN);
    return true;
  }

  function go(next: BuilderStep, key: 'next' | 'step' = 'step') {
    setMessage(null);
    run(key, async () => {
      if (!(await save())) return;
      router.replace(`/t/tests/${t.id}?step=${next}`, { scroll: false });
      router.refresh();
    });
  }

  function saveNow() {
    setMessage(null);
    run('save', async () => {
      if (await save()) {
        setMessage({ tone: 'ok', text: 'Saved.' });
        router.refresh();
      }
    });
  }

  const index = STEPS.findIndex((s) => s.id === step);
  const nextStep = STEPS[index + 1];

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-serif text-[28px] leading-tight font-bold tracking-tight">
          {details.title || 'Untitled test'}
        </h1>
        <span className={chipClass()}>Draft</span>
        {t.category_name ? <span className={chipClass('info')}>{t.category_name}</span> : null}
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
          <span className="mr-1 text-sm text-ink-3 tabular-nums">
            {sum.questions} {sum.questions === 1 ? 'question' : 'questions'} · {sum.marks} marks ·{' '}
            {formatMarks(marking.default_marks, marking.default_negative)} each
          </span>
          <Link
            href={`/t/tests/${t.id}/preview`}
            className={buttonClass('default', 'md')}
            aria-disabled={anyDirty || undefined}
            title={anyDirty ? 'Save first to preview your changes' : undefined}
          >
            Preview as student
          </Link>
          {anyDirty || step !== 'review' ? (
            <button
              type="button"
              className={buttonClass('default')}
              onClick={saveNow}
              disabled={pending || !anyDirty}
              aria-busy={isBusy('save')}
            >
              {isBusy('save') ? 'Saving…' : anyDirty ? 'Save' : 'Saved'}
            </button>
          ) : null}
          {nextStep ? (
            <button
              type="button"
              className={buttonClass('ink')}
              onClick={() => go(nextStep.id, 'next')}
              disabled={pending}
              aria-busy={isBusy('next')}
            >
              Next: {nextStep.label.toLowerCase()}
            </button>
          ) : null}
        </div>
      </div>

      <ol className="flex flex-wrap gap-1" aria-label="Builder steps">
        {STEPS.map((s, i) => (
          <li key={s.id}>
            <button
              type="button"
              onClick={() => go(s.id)}
              disabled={pending}
              aria-current={s.id === step ? 'step' : undefined}
              className={
                'flex min-h-10 items-center gap-2 rounded-[8px] px-3 text-sm font-semibold text-ink-3 hover:bg-sunk ' +
                'aria-[current=step]:bg-ink aria-[current=step]:text-white'
              }
            >
              <span
                aria-hidden="true"
                className={`grid size-5 place-items-center rounded-full text-[11px] ${i < index ? 'bg-ok text-white' : 'bg-line-2 text-ink-2'}`}
              >
                {i < index ? '✓' : i + 1}
              </span>
              {s.label}
            </button>
          </li>
        ))}
      </ol>

      {message ? (
        <Alert tone={message.tone} live>
          <span>{message.text}</span>
        </Alert>
      ) : null}

      {step === 'details' ? (
        <DetailsStep
          value={details}
          categories={taxonomy.categories}
          onChange={(v) => {
            setDetails(v);
            mark('details');
          }}
        />
      ) : null}
      {step === 'questions' ? (
        <QuestionsStep
          testId={t.id}
          sections={sections}
          marking={marking}
          taxonomy={taxonomy}
          onChange={(s) => {
            setSections(s);
            mark('sections');
          }}
        />
      ) : null}
      {step === 'rules' ? (
        <RulesStep
          value={rules}
          presets={presets}
          overrides={sum.overrides}
          questions={sum.questions}
          onChange={(v) => {
            setRules(v);
            mark('rules');
          }}
        />
      ) : null}
      {step === 'assign' ? (
        <AssignStep
          batches={batches}
          batchIds={batchIds}
          people={people}
          onChange={(b, p) => {
            setBatchIds(b);
            setPeople(p);
            mark('assign');
          }}
        />
      ) : null}
      {step === 'review' ? (
        <ReviewStep detail={detail} dirty={anyDirty} pending={pending} onGo={go} onSave={save} />
      ) : null}
    </>
  );
}
