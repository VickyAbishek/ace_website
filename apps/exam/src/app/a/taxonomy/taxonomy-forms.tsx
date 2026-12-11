'use client';

import { useActionState } from 'react';
import { FormMessage } from '@/components/ui/form-message';
import { initialFormState } from '@/components/ui/form-state';
import { buttonClass, inputClass, labelClass, selectClass } from '@/components/ui/styles';
import { SubmitButton } from '@/components/ui/submit-button';
import { addTopic, saveCategory, saveSubject, setArchived } from './actions';

type Category = { id: string; name: string; short_name: string | null; vertical: number };

export function CategoryForm({ category }: { category?: Category }) {
  const [state, action] = useActionState(saveCategory, initialFormState);
  const p = category ? `cat-${category.id}` : 'cat-new';
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      {category ? <input type="hidden" name="id" value={category.id} /> : null}
      <div className="min-w-48 flex-1">
        <label htmlFor={`${p}-name`} className={category ? 'sr-only' : labelClass}>
          Name
        </label>
        <input
          id={`${p}-name`}
          name="name"
          required
          maxLength={80}
          defaultValue={category?.name}
          className={inputClass}
        />
      </div>
      <div className="w-32">
        <label htmlFor={`${p}-short`} className={category ? 'sr-only' : labelClass}>
          Short name
        </label>
        <input
          id={`${p}-short`}
          name="shortName"
          maxLength={20}
          defaultValue={category?.short_name ?? ''}
          className={inputClass}
        />
      </div>
      <div className="w-44">
        <label htmlFor={`${p}-vertical`} className={category ? 'sr-only' : labelClass}>
          Group
        </label>
        <select
          id={`${p}-vertical`}
          name="vertical"
          defaultValue={String(category?.vertical ?? 4)}
          className={selectClass}
        >
          <option value="4">Government exams</option>
          <option value="5">Entrance exams</option>
        </select>
      </div>
      <SubmitButton variant={category ? 'default' : 'primary'} pendingText="Saving…">
        {category ? 'Save' : 'Add category'}
      </SubmitButton>
      <div className="basis-full empty:hidden">
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function SubjectForm({ subject }: { subject?: { id: string; name: string } }) {
  const [state, action] = useActionState(saveSubject, initialFormState);
  const p = subject ? `subj-${subject.id}` : 'subj-new';
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      {subject ? <input type="hidden" name="id" value={subject.id} /> : null}
      <div className="min-w-48 flex-1">
        <label htmlFor={`${p}-name`} className={subject ? 'sr-only' : labelClass}>
          {subject ? `Rename ${subject.name}` : 'New subject'}
        </label>
        <input
          id={`${p}-name`}
          name="name"
          required
          maxLength={80}
          defaultValue={subject?.name}
          className={inputClass}
        />
      </div>
      <SubmitButton variant={subject ? 'default' : 'primary'} pendingText="Saving…">
        {subject ? 'Rename' : 'Add subject'}
      </SubmitButton>
      <div className="basis-full empty:hidden">
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function TopicForm({ subjectId, subjectName }: { subjectId: string; subjectName: string }) {
  const [state, action] = useActionState(addTopic, initialFormState);
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="subjectId" value={subjectId} />
      <div className="min-w-48 flex-1">
        <label htmlFor={`topic-${subjectId}`} className="sr-only">
          New topic in {subjectName}
        </label>
        <input
          id={`topic-${subjectId}`}
          name="name"
          required
          maxLength={80}
          placeholder="New topic"
          className={inputClass}
        />
      </div>
      <SubmitButton variant="default" size="sm" pendingText="Adding…">
        Add topic
      </SubmitButton>
      <div className="basis-full empty:hidden">
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function ArchiveToggle({
  table,
  id,
  archived,
  label,
}: {
  table: 'exam_categories' | 'subjects' | 'topics';
  id: string;
  archived: boolean;
  label: string;
}) {
  const [state, action] = useActionState(setArchived, initialFormState);
  return (
    <form action={action} className="inline">
      <input type="hidden" name="table" value={table} />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="archive" value={archived ? 'false' : 'true'} />
      <button
        type="submit"
        className={buttonClass('ghost', 'sm')}
        aria-label={`${archived ? 'Restore' : 'Archive'} ${label}`}
      >
        {archived ? 'Restore' : 'Archive'}
      </button>
      {state && !state.ok ? (
        <span role="alert" className="ml-2 text-sm text-bad">
          {state.message}
        </span>
      ) : null}
    </form>
  );
}
