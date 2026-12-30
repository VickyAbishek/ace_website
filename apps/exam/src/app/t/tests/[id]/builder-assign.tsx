'use client';

import { useState, useTransition } from 'react';
import { Alert } from '@/components/ui/alert';
import { buttonClass, inputClass, labelClass, panelClass } from '@/components/ui/styles';
import { searchStudents, type StudentHit } from '../actions';

export interface PersonPick {
  id: string;
  full_name: string;
  roll_no: string | null;
}

interface Props {
  batches: { id: string; name: string }[];
  batchIds: string[];
  people: PersonPick[];
  onChange: (batchIds: string[], people: PersonPick[]) => void;
}

/** Step 4: batches and individual students (TST-06). Students in a batch get the test automatically. */
export function AssignStep({ batches, batchIds, people, onChange }: Props) {
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <section className={`${panelClass} flex flex-col gap-2 p-5`} aria-labelledby="batches-h">
        <h2 id="batches-h" className="font-serif text-lg font-bold">
          Batches
        </h2>
        <p className="text-sm text-ink-3">
          Everyone in a ticked batch can take the test, including students added later.
        </p>
        {batches.length === 0 ? (
          <p className="text-sm text-ink-2">No batches yet. An admin can add them under Batches.</p>
        ) : null}
        {batches.map((b) => (
          <label key={b.id} className="flex min-h-10 items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={batchIds.includes(b.id)}
              onChange={(e) =>
                onChange(e.target.checked ? [...batchIds, b.id] : batchIds.filter((x) => x !== b.id), people)
              }
            />
            {b.name}
          </label>
        ))}
      </section>
      <StudentPicker people={people} onChange={(p) => onChange(batchIds, p)} />
    </div>
  );
}

export function StudentPicker({
  people,
  onChange,
  title = 'Individual students',
  bare = false,
}: {
  people: PersonPick[];
  onChange: (p: PersonPick[]) => void;
  title?: string;
  /** Inside another panel: no border of its own and a smaller heading. */
  bare?: boolean;
}) {
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<StudentHit[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const chosen = new Set(people.map((p) => p.id));

  function search() {
    setError(null);
    start(async () => {
      const res = await searchStudents(q.trim());
      if (!res.ok) setError(res.message);
      else setHits(res.rows);
    });
  }

  return (
    <section
      className={bare ? 'flex flex-col gap-3' : `${panelClass} flex flex-col gap-3 p-5`}
      aria-labelledby="students-h"
    >
      {bare ? (
        <h3 id="students-h" className={labelClass}>
          {title}
        </h3>
      ) : (
        <h2 id="students-h" className="font-serif text-lg font-bold">
          {title}
        </h2>
      )}
      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          search();
        }}
      >
        <label className="flex-1">
          <span className={labelClass}>Find by name, email or roll number</span>
          <input className={inputClass} value={q} minLength={2} onChange={(e) => setQ(e.target.value)} />
        </label>
        <button className={buttonClass()} disabled={pending || q.trim().length < 2} aria-busy={pending}>
          {pending ? 'Finding…' : 'Find'}
        </button>
      </form>
      {error ? (
        <Alert tone="err" live>
          <span>{error}</span>
        </Alert>
      ) : null}
      {hits ? (
        hits.length === 0 ? (
          <p className="text-sm text-ink-2" role="status">
            No active student matches “{q}”.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-line-2" aria-label="Matching students">
            {hits.map((h) => (
              <li key={h.id} className="flex items-center gap-2 py-2 text-sm">
                <span className="flex-1">
                  <span className="font-semibold">{h.full_name}</span>
                  <span className="text-ink-3">
                    {' '}
                    · {h.roll_no ?? h.email}
                    {h.batches.length ? ` · ${h.batches.join(', ')}` : ' · no batch'}
                  </span>
                </span>
                <button
                  type="button"
                  className={buttonClass('default', 'sm')}
                  disabled={chosen.has(h.id)}
                  onClick={() =>
                    onChange([...people, { id: h.id, full_name: h.full_name, roll_no: h.roll_no }])
                  }
                >
                  {chosen.has(h.id) ? 'Added' : `Add ${h.full_name}`}
                </button>
              </li>
            ))}
          </ul>
        )
      ) : null}
      {people.length ? (
        <ul className="flex flex-wrap gap-1.5" aria-label="Students assigned directly">
          {people.map((p) => (
            <li
              key={p.id}
              className="flex items-center gap-1 rounded-full bg-line-2 py-0.5 pr-1 pl-3 text-sm"
            >
              {p.full_name}
              <button
                type="button"
                className="grid size-6 place-items-center rounded-full hover:bg-sunk"
                aria-label={`Remove ${p.full_name}`}
                onClick={() => onChange(people.filter((x) => x.id !== p.id))}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-ink-3">Nobody added individually.</p>
      )}
    </section>
  );
}
