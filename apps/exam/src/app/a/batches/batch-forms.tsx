'use client';

import { useActionState } from 'react';
import { FormMessage } from '@/components/ui/form-message';
import { initialFormState } from '@/components/ui/form-state';
import { buttonClass, inputClass, labelClass, selectClass } from '@/components/ui/styles';
import { SubmitButton } from '@/components/ui/submit-button';
import { addMember, createBatch, removeMember, setBatchArchived, updateBatch } from './actions';

export type CategoryOption = { id: string; name: string };
type Batch = {
  id: string;
  name: string;
  category_id: string | null;
  starts_on: string | null;
  ends_on: string | null;
};

function BatchFields({
  batch,
  categories,
  idPrefix,
}: {
  batch?: Batch;
  categories: CategoryOption[];
  idPrefix: string;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div className="sm:col-span-2 lg:col-span-1">
        <label htmlFor={`${idPrefix}-name`} className={labelClass}>
          Name
        </label>
        <input
          id={`${idPrefix}-name`}
          name="name"
          required
          maxLength={80}
          defaultValue={batch?.name}
          className={inputClass}
        />
      </div>
      <div>
        <label htmlFor={`${idPrefix}-category`} className={labelClass}>
          Exam category
        </label>
        <select
          id={`${idPrefix}-category`}
          name="categoryId"
          defaultValue={batch?.category_id ?? ''}
          className={selectClass}
        >
          <option value="">None</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor={`${idPrefix}-starts`} className={labelClass}>
          Starts
        </label>
        <input
          id={`${idPrefix}-starts`}
          name="startsOn"
          type="date"
          defaultValue={batch?.starts_on ?? ''}
          className={inputClass}
        />
      </div>
      <div>
        <label htmlFor={`${idPrefix}-ends`} className={labelClass}>
          Ends
        </label>
        <input
          id={`${idPrefix}-ends`}
          name="endsOn"
          type="date"
          defaultValue={batch?.ends_on ?? ''}
          className={inputClass}
        />
      </div>
    </div>
  );
}

export function CreateBatchForm({ categories }: { categories: CategoryOption[] }) {
  const [state, action] = useActionState(createBatch, initialFormState);
  return (
    <form action={action} className="flex flex-col gap-3">
      <BatchFields categories={categories} idPrefix="new-batch" />
      <FormMessage state={state} />
      <div>
        <SubmitButton pendingText="Creating…">Create batch</SubmitButton>
      </div>
    </form>
  );
}

export function EditBatchForm({ batch, categories }: { batch: Batch; categories: CategoryOption[] }) {
  const [state, action] = useActionState(updateBatch, initialFormState);
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="id" value={batch.id} />
      <BatchFields batch={batch} categories={categories} idPrefix="edit-batch" />
      <FormMessage state={state} />
      <div>
        <SubmitButton variant="ink" pendingText="Saving…">
          Save changes
        </SubmitButton>
      </div>
    </form>
  );
}

export function ArchiveBatchForm({ id, archived }: { id: string; archived: boolean }) {
  const [state, action] = useActionState(setBatchArchived, initialFormState);
  return (
    <form action={action} className="flex flex-wrap items-center gap-3">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="archive" value={archived ? 'false' : 'true'} />
      <SubmitButton variant="default" pendingText="Saving…">
        {archived ? 'Restore batch' : 'Archive batch'}
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

export function AddMemberForm({ batchId, emails }: { batchId: string; emails: string[] }) {
  const [state, action] = useActionState(addMember, initialFormState);
  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="batchId" value={batchId} />
      <label htmlFor="member-email" className={labelClass}>
        Add a teacher or student by email
      </label>
      <div className="flex flex-wrap gap-2">
        <input
          id="member-email"
          name="email"
          type="email"
          list="people-emails"
          required
          className={`${inputClass} max-w-sm`}
        />
        <datalist id="people-emails">
          {emails.map((e) => (
            <option key={e} value={e} />
          ))}
        </datalist>
        <SubmitButton pendingText="Adding…">Add</SubmitButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

export function RemoveMemberButton({
  batchId,
  personId,
  name,
}: {
  batchId: string;
  personId: string;
  name: string;
}) {
  const [state, action] = useActionState(removeMember, initialFormState);
  return (
    <form action={action} className="inline">
      <input type="hidden" name="batchId" value={batchId} />
      <input type="hidden" name="personId" value={personId} />
      <button
        type="submit"
        className={buttonClass('ghost', 'sm')}
        aria-label={`Remove ${name} from this batch`}
      >
        Remove
      </button>
      {state && !state.ok ? (
        <span role="alert" className="ml-2 text-sm text-bad">
          {state.message}
        </span>
      ) : null}
    </form>
  );
}
