'use client';

import { buttonClass, chipClass, panelClass, selectClass } from '@/components/ui/styles';
import { nameKey, type NameKind, type UnknownName } from '@/lib/questions/import-names';

const KIND_LABEL: Record<NameKind, string> = { subject: 'Subject', topic: 'Topic', category: 'Exam category' };

interface NameFixesProps {
  unknown: UnknownName[];
  /** Admins may create subjects and topics. An exam category is matched or left out (it is optional). */
  canCreate: boolean;
  disabled: boolean;
  /** The name being created right now, by its key, so only that button spins. */
  creating: string | null;
  /** `existing` is an existing name, or '' to leave an exam category out of those rows. */
  onMatch: (u: UnknownName, existing: string) => void;
  onCreate: (u: UnknownName) => void;
}

/**
 * "Names we don't recognise": each misspelt or new name once, however many rows use it. Matching rewrites
 * every row that uses the name; creating adds the subject or topic to the syllabus straight away.
 */
export function NameFixes({ unknown, canCreate, disabled, creating, onMatch, onCreate }: NameFixesProps) {
  if (unknown.length === 0) return null;
  return (
    <section className={`${panelClass} flex flex-col gap-3 p-[18px]`} aria-labelledby="name-fixes-h">
      <div>
        <h2 id="name-fixes-h" className="text-base font-semibold">
          {unknown.length === 1 ? '1 name we don’t recognise' : `${unknown.length} names we don’t recognise`}
        </h2>
        <p className="text-sm text-ink-3">
          Match each one to an existing name{canCreate ? ', or create it' : ''}. Every row that uses it is fixed
          at once; your file is not changed.
        </p>
      </div>
      <ul className="flex flex-col divide-y divide-line-2">
        {unknown.map((u) => {
          const key = nameKey(u.kind, u.name, u.subject);
          const creatable = canCreate && u.kind !== 'category';
          // The likely meaning first, then the rest.
          const choices = u.suggestion ? [u.suggestion, ...u.choices.filter((c) => c !== u.suggestion)] : u.choices;
          const selectId = `fix-${key.replace(/[^a-z0-9]+/gi, '-')}`;
          return (
            <li key={key} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
              <div className="min-w-[220px] flex-1">
                <span className="text-xs font-semibold tracking-wide text-ink-3 uppercase">
                  {KIND_LABEL[u.kind]}
                  {u.subject ? ` in ${u.subject}` : ''}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <b>“{u.name}”</b>
                  <span className={chipClass()}>{u.rows === 1 ? '1 row' : `${u.rows} rows`}</span>
                </div>
              </div>
              {choices.length ? (
                <div className="w-64">
                  <label htmlFor={selectId} className="sr-only">
                    Match “{u.name}” to an existing {KIND_LABEL[u.kind].toLowerCase()}
                  </label>
                  <select
                    id={selectId}
                    className={selectClass}
                    value=""
                    disabled={disabled}
                    onChange={(e) => e.target.value && onMatch(u, e.target.value)}
                  >
                    <option value="">Use an existing one…</option>
                    {choices.map((c) => (
                      <option key={c} value={c}>
                        {c}
                        {c === u.suggestion ? ' (closest)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
              {u.suggestion ? (
                <button
                  type="button"
                  className={buttonClass('default', 'sm')}
                  disabled={disabled}
                  onClick={() => onMatch(u, u.suggestion!)}
                >
                  Use “{u.suggestion}”
                </button>
              ) : null}
              {creatable ? (
                <button
                  type="button"
                  className={buttonClass('ghost', 'sm')}
                  disabled={disabled}
                  aria-busy={creating === key}
                  onClick={() => onCreate(u)}
                >
                  {creating === key ? 'Creating…' : `Create ${u.kind} “${u.name}”`}
                </button>
              ) : u.kind === 'category' ? (
                <button
                  type="button"
                  className={buttonClass('ghost', 'sm')}
                  disabled={disabled}
                  onClick={() => onMatch(u, '')}
                >
                  Leave it out
                </button>
              ) : !choices.length ? (
                <span className="text-sm text-ink-3">Ask an admin to add it, then check again.</span>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
