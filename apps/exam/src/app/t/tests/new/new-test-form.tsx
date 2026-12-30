'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Alert } from '@/components/ui/alert';
import { buttonClass } from '@/components/ui/styles';
import type { DetailsInput } from '@/lib/tests/draft';
import { DetailsStep } from '../[id]/builder-details';
import { createTest } from '../actions';

/** Step 1 for a test that does not exist yet: create the draft, then carry on in the builder. */
export function NewTestForm({ categories }: { categories: { id: string; name: string }[] }) {
  const router = useRouter();
  const [value, setValue] = useState<DetailsInput>({
    title: '',
    description: '',
    instructions: '',
    category_id: null,
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        start(async () => {
          const res = await createTest(value);
          if (!res.ok) setError(res.message);
          else router.push(`/t/tests/${res.testId}?step=questions`);
        });
      }}
    >
      <DetailsStep value={value} categories={categories} onChange={setValue} />
      {error ? (
        <Alert tone="err" live>
          <span>{error}</span>
        </Alert>
      ) : null}
      <div className="flex max-w-[760px] justify-end">
        <button className={buttonClass('ink')} disabled={pending} aria-busy={pending}>
          {pending ? 'Creating…' : 'Create and add questions'}
        </button>
      </div>
    </form>
  );
}
