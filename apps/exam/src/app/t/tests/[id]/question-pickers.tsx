'use client';

import { useState, useTransition } from 'react';
import { Alert } from '@/components/ui/alert';
import { buttonClass, inputBaseClass, inputClass, labelClass, selectClass } from '@/components/ui/styles';
import { formatDate } from '@/lib/format';
import { DIFFICULTY_LABEL, QUESTION_TYPES, TYPE_LABEL } from '@/lib/questions/payload';
import type { Taxonomy } from '@/lib/questions/queries';
import type { QuestionBrief } from '@/lib/tests/draft';
import { describePick, type PickSummary } from '@/lib/tests/pick';
import { pickQuestions, searchBankForTest } from '../actions';

const DIFFICULTIES = [1, 2, 3, 4, 5];

interface PickProps {
  testId: string;
  taxonomy: Taxonomy;
  sectionTitle: string;
  exclude: string[];
  onAdd: (briefs: QuestionBrief[]) => number;
}

/**
 * Smart pick (PLAN §8.5, TST-08/11): N questions by syllabus and difficulty, skipping recent and already-seen
 * ones. The database chooses and says how many repeats it had to add; the questions go straight into the section.
 */
export function SmartPick({ testId, taxonomy, sectionTitle, exclude, onAdd }: PickProps) {
  const [subject, setSubject] = useState('');
  const [topic, setTopic] = useState('');
  const [type, setType] = useState('');
  const [difficulties, setDifficulties] = useState<number[]>([]);
  const [count, setCount] = useState('10');
  const [avoidDays, setAvoidDays] = useState(true);
  const [days, setDays] = useState('30');
  const [avoidSeen, setAvoidSeen] = useState(true);
  const [summary, setSummary] = useState<PickSummary | null>(null);
  const [pending, start] = useTransition();
  const topics = taxonomy.topics.filter((t) => t.subject_id === subject);

  function pick() {
    setSummary(null);
    const n = Number(count);
    if (!Number.isInteger(n) || n < 1 || n > 200) {
      setSummary({ tone: 'err', message: 'Pick 1 to 200 questions at a time.' });
      return;
    }
    const d = Number(days);
    if (avoidDays && (!Number.isInteger(d) || d < 1 || d > 3650)) {
      setSummary({ tone: 'err', message: 'Enter a number of days from 1 to 3,650.' });
      return;
    }
    start(async () => {
      const res = await pickQuestions({
        test_id: testId,
        count: n,
        avoid_used_days: avoidDays ? d : null,
        avoid_seen: avoidSeen,
        exclude_question_ids: exclude,
        filters: {
          ...(subject ? { subject_id: subject } : {}),
          ...(topic ? { topic_id: topic } : {}),
          ...(type ? { type } : {}),
          ...(difficulties.length ? { difficulties } : {}),
        },
      });
      if (!res.ok) {
        setSummary({ tone: 'err', message: res.message });
        return;
      }
      const added = onAdd(res.result.questions);
      const s = describePick(res.result);
      setSummary(added ? { ...s, message: `${s.message} Added ${added} to ${sectionTitle}.` } : s);
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2">
        <label>
          <span className={labelClass}>Subject</span>
          <select
            className={selectClass}
            value={subject}
            onChange={(e) => {
              setSubject(e.target.value);
              setTopic('');
            }}
          >
            <option value="">Any</option>
            {taxonomy.subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className={labelClass}>Topic</span>
          <select
            className={selectClass}
            value={topic}
            disabled={!subject}
            onChange={(e) => setTopic(e.target.value)}
          >
            <option value="">Any</option>
            {topics.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className={labelClass}>Type</span>
          <select className={selectClass} value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">Any</option>
            {QUESTION_TYPES.map((t) => (
              <option key={t} value={t}>
                {TYPE_LABEL[t]}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className={labelClass}>How many</span>
          <input
            className={`${inputClass} tabular-nums`}
            inputMode="numeric"
            value={count}
            onChange={(e) => setCount(e.target.value)}
          />
        </label>
      </div>
      <fieldset>
        <legend className={labelClass}>Difficulty (none ticked = any)</legend>
        <div className="flex flex-wrap gap-x-3">
          {DIFFICULTIES.map((d) => (
            <label key={d} className="flex min-h-9 items-center gap-1.5 text-sm">
              <input
                type="checkbox"
                checked={difficulties.includes(d)}
                onChange={(e) =>
                  setDifficulties(
                    e.target.checked ? [...difficulties, d] : difficulties.filter((x) => x !== d),
                  )
                }
              />
              {DIFFICULTY_LABEL[d]}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <label className="flex min-h-9 items-center gap-2">
          <input type="checkbox" checked={avoidDays} onChange={(e) => setAvoidDays(e.target.checked)} />
          Skip questions used in any test in the last
        </label>
        <input
          aria-label="Days"
          className={`${inputBaseClass} min-h-8 w-16 px-2 tabular-nums`}
          inputMode="numeric"
          value={days}
          disabled={!avoidDays}
          onChange={(e) => setDays(e.target.value)}
        />
        <span>days</span>
      </div>
      <label className="flex min-h-9 items-center gap-2 text-sm">
        <input type="checkbox" checked={avoidSeen} onChange={(e) => setAvoidSeen(e.target.checked)} />
        Skip questions the assigned students have already seen
      </label>
      {summary ? (
        <Alert tone={summary.tone} live>
          <span>{summary.message}</span>
        </Alert>
      ) : null}
      <div className="flex justify-end">
        <button type="button" className={buttonClass('primary')} disabled={pending} aria-busy={pending} onClick={pick}>
          {pending ? 'Picking…' : `Add ${count || 'N'} to ${sectionTitle || 'this section'}`}
        </button>
      </div>
      <p className="text-xs text-ink-3">
        “Already seen” uses the batches and students saved on the Assign step.
      </p>
    </div>
  );
}

interface BankProps {
  taxonomy: Taxonomy;
  sectionTitle: string;
  inTest: Set<string>;
  onAdd: (briefs: QuestionBrief[]) => number;
}

/** Search the bank and add questions one at a time (no keys: search_questions never returns them). */
export function BankPicker({ taxonomy, sectionTitle, inTest, onAdd }: BankProps) {
  const [q, setQ] = useState('');
  const [subject, setSubject] = useState('');
  const [type, setType] = useState('');
  const [rows, setRows] = useState<QuestionBrief[] | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function search(nextPage: number) {
    setError(null);
    start(async () => {
      const res = await searchBankForTest({
        page: nextPage,
        ...(q.trim() ? { q: q.trim() } : {}),
        ...(subject ? { subject_id: subject } : {}),
        ...(type ? { type } : {}),
      });
      if (!res.ok) {
        setError(res.message);
        return;
      }
      setRows(nextPage === 1 ? res.rows : [...(rows ?? []), ...res.rows]);
      setTotal(res.total);
      setPage(nextPage);
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          search(1);
        }}
      >
        <label>
          <span className={labelClass}>Search question text or Q-number</span>
          <input className={inputClass} value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <select
            aria-label="Subject"
            className={selectClass}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
          >
            <option value="">Any subject</option>
            {taxonomy.subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Type"
            className={selectClass}
            value={type}
            onChange={(e) => setType(e.target.value)}
          >
            <option value="">Any type</option>
            {QUESTION_TYPES.map((t) => (
              <option key={t} value={t}>
                {TYPE_LABEL[t]}
              </option>
            ))}
          </select>
        </div>
        <button className={buttonClass('default', 'md', 'self-end')} disabled={pending} aria-busy={pending}>
          {pending ? 'Searching…' : 'Search'}
        </button>
      </form>
      {error ? (
        <Alert tone="err" live>
          <span>{error}</span>
        </Alert>
      ) : null}
      {rows ? (
        rows.length === 0 ? (
          <p className="text-sm text-ink-2">No questions match. Try fewer words or another subject.</p>
        ) : (
          <>
            <p className="text-xs text-ink-3" role="status">
              {total.toLocaleString('en-IN')} found
            </p>
            <ul className="flex max-h-[440px] flex-col divide-y divide-line-2 overflow-y-auto">
              {rows.map((r) => {
                const added = inTest.has(r.question_id);
                return (
                  <li key={r.question_id} className="flex items-start gap-2 py-2">
                    <div className="min-w-0 flex-1">
                      <div className="text-xs text-ink-3">
                        <span className="font-semibold tabular-nums">Q-{r.number}</span> ·{' '}
                        {TYPE_LABEL[r.type]} · {r.subject}
                        {r.topic ? ` · ${r.topic}` : ''} ·{' '}
                        {r.last_used_at ? `used ${formatDate(r.last_used_at)}` : 'never used'}
                      </div>
                      <div className="line-clamp-2 text-sm">{r.stem}</div>
                    </div>
                    <button
                      type="button"
                      className={buttonClass(added ? 'ghost' : 'default', 'sm')}
                      disabled={added}
                      aria-label={
                        added ? `Q-${r.number} is in the test` : `Add Q-${r.number} to ${sectionTitle}`
                      }
                      onClick={() => onAdd([r])}
                    >
                      {added ? 'Added' : 'Add'}
                    </button>
                  </li>
                );
              })}
            </ul>
            {rows.length < total ? (
              <button
                type="button"
                className={buttonClass('ghost', 'sm', 'self-center')}
                disabled={pending}
                onClick={() => search(page + 1)}
              >
                Show more
              </button>
            ) : null}
          </>
        )
      ) : null}
    </div>
  );
}
