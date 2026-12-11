'use client';

import { useActionState } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { FormMessage } from '@/components/ui/form-message';
import { initialFormState } from '@/components/ui/form-state';
import { buttonClass, inputClass, labelClass, selectClass } from '@/components/ui/styles';
import { SubmitButton } from '@/components/ui/submit-button';
import { addPerson } from './actions';
import type { BatchOption } from './person-controls';

export function AddPersonDialog({ batches }: { batches: BatchOption[] }) {
  return (
    <Dialog trigger="Add person" triggerVariant="primary" triggerSize="md" title="Add a person">
      {(close) => <AddPersonForm batches={batches} onCancel={close} />}
    </Dialog>
  );
}

function AddPersonForm({ batches, onCancel }: { batches: BatchOption[]; onCancel: () => void }) {
  const [state, action] = useActionState(addPerson, initialFormState);
  const field = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label htmlFor={`add-${name}`} className={labelClass}>
        {label}
      </label>
      <input id={`add-${name}`} name={name} className={inputClass} {...props} />
    </div>
  );
  return (
    <form action={action} className="flex flex-col gap-3">
      <p className="text-sm text-ink-3">
        They sign in with this Google email and go straight to their dashboard.
      </p>
      {field('email', 'Google email', { type: 'email', required: true, autoComplete: 'off' })}
      {field('full_name', 'Full name', { required: true, maxLength: 120 })}
      <div className="grid grid-cols-2 gap-3">
        {field('roll_no', 'Roll number (optional)', { maxLength: 40 })}
        {field('phone', 'Phone (optional)', { type: 'tel', maxLength: 20 })}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="add-role" className={labelClass}>
            Role
          </label>
          <select id="add-role" name="role" className={selectClass} defaultValue="student">
            <option value="student">Student</option>
            <option value="teacher">Teacher</option>
          </select>
        </div>
        <div>
          <label htmlFor="add-batch" className={labelClass}>
            Batch
          </label>
          <select id="add-batch" name="batch" className={selectClass} defaultValue="">
            <option value="">No batch</option>
            {batches.map((b) => (
              <option key={b.id} value={b.name}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      <FormMessage state={state} />
      <div className="flex justify-end gap-2">
        <button type="button" className={buttonClass('ghost')} onClick={onCancel}>
          {state?.ok ? 'Done' : 'Cancel'}
        </button>
        <SubmitButton pendingText="Adding…">Add person</SubmitButton>
      </div>
    </form>
  );
}
