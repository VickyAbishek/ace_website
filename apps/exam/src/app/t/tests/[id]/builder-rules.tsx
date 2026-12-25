'use client';

import { inputClass, labelClass, panelClass, selectClass } from '@/components/ui/styles';
import { applyPreset, formatMarks, type Preset, type PresetId } from '@/lib/tests/draft';
import { markingOf, type RulesForm } from '@/lib/tests/forms';
import { LockNote } from './lock-note';

interface Props {
  value: RulesForm;
  presets: Preset[];
  questions: number;
  overrides: number;
  onChange: (v: RulesForm) => void;
}

/** Step 3: timing, attempts, shuffling, marking scheme and when papers are marked (PLAN §8.5, mockup t-build). */
export function RulesStep({ value: f, presets, questions, overrides, onChange }: Props) {
  const set = <K extends keyof RulesForm>(k: K, v: RulesForm[K]) => onChange({ ...f, [k]: v });
  const practice = f.mode === 'practice';

  function choosePreset(id: PresetId) {
    const m = applyPreset(markingOf(f), id, presets);
    onChange({
      ...f,
      marking_preset: m.marking_preset,
      marks: String(m.default_marks),
      negative: String(m.default_negative),
      blank_penalty: String(m.blank_penalty),
      answer_not_known_option: m.answer_not_known_option,
    });
  }

  return (
    <>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section className={`${panelClass} flex flex-col gap-3 p-5`} aria-labelledby="timing-h">
          <h2 id="timing-h" className="font-serif text-lg font-bold">
            Timing
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <label>
              <span className={labelClass}>Opens (IST)</span>
              <input
                type="datetime-local"
                className={`${inputClass} tabular-nums`}
                value={f.opens}
                onChange={(e) => set('opens', e.target.value)}
              />
            </label>
            <label>
              <span className={labelClass}>Closes (IST){practice ? ', optional' : ''}</span>
              <input
                type="datetime-local"
                className={`${inputClass} tabular-nums`}
                value={f.closes}
                onChange={(e) => set('closes', e.target.value)}
              />
            </label>
            {practice ? null : (
              <label className="sm:col-span-2">
                <span className={labelClass}>Results publish at (IST), blank = 30 minutes after closing</span>
                <input
                  type="datetime-local"
                  className={`${inputClass} tabular-nums`}
                  value={f.releases}
                  onChange={(e) => set('releases', e.target.value)}
                />
              </label>
            )}
            <label>
              <span className={labelClass}>Duration in minutes{practice ? ', blank = untimed' : ''}</span>
              <input
                className={`${inputClass} tabular-nums`}
                inputMode="numeric"
                value={f.duration}
                onChange={(e) => set('duration', e.target.value)}
              />
            </label>
            <label>
              <span className={labelClass}>Late entry until (minutes after opening)</span>
              <input
                className={`${inputClass} tabular-nums`}
                inputMode="numeric"
                placeholder="No cutoff"
                value={f.lateEntry}
                onChange={(e) => set('lateEntry', e.target.value)}
              />
            </label>
            <label>
              <span className={labelClass}>Attempts{practice ? ', blank = unlimited' : ''}</span>
              <input
                className={`${inputClass} tabular-nums`}
                inputMode="numeric"
                value={f.attempts}
                onChange={(e) => set('attempts', e.target.value)}
              />
            </label>
            <label>
              <span className={labelClass}>Mode</span>
              <select
                className={selectClass}
                value={f.mode}
                onChange={(e) => {
                  const mode = e.target.value as RulesForm['mode'];
                  onChange({
                    ...f,
                    mode,
                    evaluation_mode: mode === 'practice' ? 'instant' : f.evaluation_mode,
                  });
                }}
              >
                <option value="exam">Exam</option>
                <option value="practice">Practice</option>
              </select>
            </label>
          </div>
          <label className="flex min-h-9 items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={f.shuffle_questions}
              onChange={(e) => set('shuffle_questions', e.target.checked)}
            />
            Shuffle question order within sections
          </label>
          <label className="flex min-h-9 items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={f.shuffle_options}
              onChange={(e) => set('shuffle_options', e.target.checked)}
            />
            Shuffle options (questions set to a fixed order keep it)
          </label>
        </section>

        <div className="flex flex-col gap-4">
          <section className={`${panelClass} flex flex-col gap-3 p-5`} aria-labelledby="marking-h">
            <h2 id="marking-h" className="font-serif text-lg font-bold">
              Marking
            </h2>
            <div role="radiogroup" aria-labelledby="marking-h" className="flex flex-wrap gap-1.5">
              {[
                ...presets.map((p) => ({ id: p.id as PresetId, label: p.label })),
                { id: 'custom' as PresetId, label: 'Custom' },
              ].map((p) => (
                <label
                  key={p.id}
                  className="flex min-h-9 cursor-pointer items-center rounded-full border border-line px-3 text-[13px] font-semibold text-ink-2 has-checked:border-ink has-checked:bg-ink has-checked:text-white has-focus-visible:outline-2"
                >
                  <input
                    type="radio"
                    name="preset"
                    className="sr-only"
                    checked={f.marking_preset === p.id}
                    onChange={() => choosePreset(p.id)}
                  />
                  {p.label}
                </label>
              ))}
            </div>
            {f.marking_preset === 'custom' ? (
              <div className="grid gap-3 sm:grid-cols-3">
                <label>
                  <span className={labelClass}>Marks per question</span>
                  <input
                    className={`${inputClass} tabular-nums`}
                    inputMode="decimal"
                    value={f.marks}
                    onChange={(e) => set('marks', e.target.value)}
                  />
                </label>
                <label>
                  <span className={labelClass}>Minus for a wrong answer</span>
                  <input
                    className={`${inputClass} tabular-nums`}
                    inputMode="decimal"
                    value={f.negative}
                    onChange={(e) => set('negative', e.target.value)}
                  />
                </label>
                <label>
                  <span className={labelClass}>Minus for a blank</span>
                  <input
                    className={`${inputClass} tabular-nums`}
                    inputMode="decimal"
                    value={f.blank_penalty}
                    disabled={!f.answer_not_known_option}
                    onChange={(e) => set('blank_penalty', e.target.value)}
                  />
                </label>
                <label className="flex min-h-9 items-center gap-2 text-sm sm:col-span-3">
                  <input
                    type="checkbox"
                    checked={f.answer_not_known_option}
                    onChange={(e) =>
                      onChange({
                        ...f,
                        answer_not_known_option: e.target.checked,
                        blank_penalty: e.target.checked ? f.blank_penalty : '0',
                      })
                    }
                  />
                  Add option E “Answer not known” (scores 0) to single-correct questions
                </label>
              </div>
            ) : null}
            <p className="text-sm text-ink-2">
              {formatMarks(Number(f.marks) || 0, Number(f.negative) || 0)} for each of {questions}{' '}
              {questions === 1 ? 'question' : 'questions'}
              {f.answer_not_known_option
                ? `; option E scores 0 and a blank costs −${Number(f.blank_penalty) || 0}`
                : ''}
              .
              {overrides
                ? ` ${overrides} ${overrides === 1 ? 'question has' : 'questions have'} their own marks (set in Questions).`
                : ''}
              {f.marking_preset === 'gate' ? ' For 2-mark questions, set −0.667 on those questions.' : ''}
            </p>
          </section>

          <section className={`${panelClass} flex flex-col gap-2 p-5`} aria-labelledby="eval-h">
            <h2 id="eval-h" className="font-serif text-lg font-bold">
              When are papers marked?
            </h2>
            {(
              [
                [
                  'teacher',
                  'Automatically, at the results time',
                  'Nothing is marked while the test runs. At the results time every paper is marked and results publish on their own. You can still fix a key or hold results back.',
                ],
                ['instant', 'As each student submits', 'For practice tests. Scores appear straight away.'],
              ] as const
            ).map(([id, title, body]) => (
              <label
                key={id}
                className={`flex items-start gap-3 rounded-[8px] border p-3 ${f.evaluation_mode === id ? 'border-ink' : 'border-line'}`}
              >
                <input
                  type="radio"
                  name="evaluation"
                  className="mt-1"
                  checked={f.evaluation_mode === id}
                  disabled={practice && id === 'teacher'}
                  onChange={() => set('evaluation_mode', id)}
                />
                <span>
                  <span className="font-semibold">{title}</span>
                  <span className="block text-sm text-ink-3">{body}</span>
                </span>
              </label>
            ))}
            {practice ? (
              <p className="text-xs text-ink-3">Practice tests are always marked on submit.</p>
            ) : null}
            <label className="flex min-h-9 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={f.solutions_visible}
                onChange={(e) => set('solutions_visible', e.target.checked)}
              />
              Show answers and explanations with results (only after everyone has finished)
            </label>
          </section>
        </div>
      </div>
      <LockNote />
    </>
  );
}
