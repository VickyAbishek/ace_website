import { panelClass } from '@/components/ui/styles';
import { formatDateTime } from '@/lib/format';
import { formatMarks } from '@/lib/tests/draft';
import type { TestDetail } from '@/lib/tests/queries';

/** The facts of a test in one list: used on Review and on a published test. */
export function TestSummary({ detail }: { detail: TestDetail }) {
  const t = detail.test;
  const items = detail.sections.reduce((n, s) => n + s.items.length, 0);
  const total = detail.sections.reduce(
    (n, s) => n + s.items.reduce((m, i) => m + (i.marks ?? t.default_marks), 0),
    0,
  );
  const assigned = [
    ...detail.assignments.batches.map((b) => `${b.name} (${b.students})`),
    ...detail.assignments.people.map((p) => p.full_name),
  ];
  const rows: [string, string][] = [
    ['Exam category', t.category_name ?? 'None'],
    [
      'Mode',
      t.mode === 'practice'
        ? 'Practice (marked on submit)'
        : t.evaluation_mode === 'instant'
          ? 'Exam, marked on submit'
          : 'Exam, marked when you start evaluation',
    ],
    ['Opens', `${formatDateTime(t.opens_at)} IST`],
    ['Closes', t.closes_at ? `${formatDateTime(t.closes_at)} IST` : 'Open-ended'],
    ...(t.mode === 'exam' && t.evaluation_mode === 'teacher'
      ? [['Results publish', t.results_release_at ? `${formatDateTime(t.results_release_at)} IST` : 'By hand'] as [string, string]]
      : []),
    [
      'Duration',
      t.duration_minutes
        ? `${t.duration_minutes} minutes${t.late_entry_minutes !== null ? `, late entry up to ${t.late_entry_minutes} min after opening` : ''}`
        : 'Untimed',
    ],
    ['Attempts', t.max_attempts === null ? 'Unlimited' : String(t.max_attempts)],
    [
      'Questions',
      `${items} in ${detail.sections.length} ${detail.sections.length === 1 ? 'section' : 'sections'}, ${Math.round(total * 1000) / 1000} marks`,
    ],
    [
      'Marking',
      `${formatMarks(t.default_marks, t.default_negative)} by default${t.answer_not_known_option ? `, option E “Answer not known”, blank −${t.blank_penalty}` : ''}`,
    ],
    [
      'Shuffle',
      t.shuffle_questions && t.shuffle_options
        ? 'Questions and options'
        : t.shuffle_questions
          ? 'Questions'
          : t.shuffle_options
            ? 'Options'
            : 'Off',
    ],
    ['Assigned to', assigned.length ? assigned.join(', ') : 'Nobody yet'],
    ['Student exceptions', detail.overrides ? String(detail.overrides) : 'None'],
  ];
  return (
    <section className={`${panelClass} p-5`} aria-labelledby="summary-h">
      <h2 id="summary-h" className="mb-3 font-serif text-lg font-bold">
        Summary
      </h2>
      <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-ink-3">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
