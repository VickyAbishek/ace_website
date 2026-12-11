'use client';

import { useActionState, useState } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { FormMessage } from '@/components/ui/form-message';
import { initialFormState } from '@/components/ui/form-state';
import { buttonClass, inputClass, labelClass, selectClass, textareaClass } from '@/components/ui/styles';
import { SubmitButton } from '@/components/ui/submit-button';
import { approvePerson, rejectPerson, setRole, setStatus } from './actions';

export type BatchOption = { id: string; name: string };
type Person = { id: string; full_name: string; role: string; status: string };

/** Pending row: pick a role and batch, then approve. Approve waits for a batch when the role is student. */
export function ApproveControls({ person, batches }: { person: Person; batches: BatchOption[] }) {
  const [state, action] = useActionState(approvePerson, initialFormState);
  const [role, setRoleValue] = useState('student');
  const [batch, setBatch] = useState('');
  const roleId = `role-${person.id}`;
  const batchId = `batch-${person.id}`;
  return (
    <div className="flex flex-wrap items-end gap-2">
      <form action={action} className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="personId" value={person.id} />
        <div className="w-[124px]">
          <label htmlFor={roleId} className="sr-only">
            Role for {person.full_name}
          </label>
          <select
            id={roleId}
            name="role"
            className={selectClass}
            value={role}
            onChange={(e) => setRoleValue(e.target.value)}
          >
            <option value="student">Student</option>
            <option value="teacher">Teacher</option>
            <option value="admin">Admin</option>
          </select>
        </div>
        <div className="w-[220px]">
          <label htmlFor={batchId} className="sr-only">
            Batch for {person.full_name}
          </label>
          <select
            id={batchId}
            name="batchId"
            className={selectClass}
            value={batch}
            onChange={(e) => setBatch(e.target.value)}
          >
            <option value="">{role === 'student' ? 'Choose batch…' : 'No batch'}</option>
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
        <SubmitButton size="sm" pendingText="Approving…" disabled={role === 'student' && !batch}>
          Approve
        </SubmitButton>
        <div className="basis-full empty:hidden">
          <FormMessage state={state && !state.ok ? state : null} />
        </div>
      </form>
      {/* Outside the approve form: forms must not nest. */}
      <RejectDialog person={person} />
    </div>
  );
}

function RejectDialog({ person }: { person: Person }) {
  return (
    <Dialog trigger="Reject" triggerVariant="ghost" title={`Reject ${person.full_name}?`}>
      {(close) => <RejectForm person={person} onCancel={close} />}
    </Dialog>
  );
}

function RejectForm({ person, onCancel }: { person: Person; onCancel: () => void }) {
  const [state, action] = useActionState(rejectPerson, initialFormState);
  const reasonId = `reason-${person.id}`;
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="personId" value={person.id} />
      <div>
        <label htmlFor={reasonId} className={labelClass}>
          Message they will see (optional)
        </label>
        <textarea id={reasonId} name="reason" rows={3} maxLength={300} className={textareaClass} />
      </div>
      <FormMessage state={state} />
      <div className="flex justify-end gap-2">
        <button type="button" className={buttonClass('ghost')} onClick={onCancel}>
          Cancel
        </button>
        <SubmitButton pendingText="Rejecting…">Reject</SubmitButton>
      </div>
    </form>
  );
}

/** Active or disabled person: change role, or disable/enable with a message. */
export function ManageDialog({ person, isSelf }: { person: Person; isSelf: boolean }) {
  return (
    <Dialog trigger="Manage" title={`Manage ${person.full_name}`}>
      {(close) => (
        <div className="flex flex-col gap-5">
          {isSelf ? (
            <p className="text-sm text-ink-3">
              This is you. Another admin has to change your role or disable your account.
            </p>
          ) : (
            <>
              <RoleForm person={person} />
              <StatusForm person={person} />
            </>
          )}
          <div className="flex justify-end">
            <button type="button" className={buttonClass('ghost')} onClick={close}>
              Close
            </button>
          </div>
        </div>
      )}
    </Dialog>
  );
}

function RoleForm({ person }: { person: Person }) {
  const [state, action] = useActionState(setRole, initialFormState);
  const id = `set-role-${person.id}`;
  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="personId" value={person.id} />
      <label htmlFor={id} className={labelClass}>
        Role
      </label>
      <div className="flex gap-2">
        <select id={id} name="role" defaultValue={person.role} className={selectClass}>
          <option value="student">Student</option>
          <option value="teacher">Teacher</option>
          <option value="admin">Admin</option>
        </select>
        <SubmitButton variant="default" pendingText="Saving…">
          Save role
        </SubmitButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

function StatusForm({ person }: { person: Person }) {
  const [state, action] = useActionState(setStatus, initialFormState);
  const disabling = person.status === 'active';
  const id = `status-reason-${person.id}`;
  return (
    <form action={action} className="flex flex-col gap-2 border-t border-line-2 pt-4">
      <input type="hidden" name="personId" value={person.id} />
      <input type="hidden" name="status" value={disabling ? 'disabled' : 'active'} />
      {disabling ? (
        <div>
          <label htmlFor={id} className={labelClass}>
            Message they will see (optional)
          </label>
          <input
            id={id}
            name="reason"
            maxLength={300}
            className={inputClass}
            placeholder="e.g. Fees pending. Call the office."
          />
        </div>
      ) : (
        <p className="text-sm text-ink-3">This account is disabled. Enabling it lets them sign in again.</p>
      )}
      <FormMessage state={state} />
      <div>
        <SubmitButton variant={disabling ? 'danger' : 'ink'} pendingText="Saving…">
          {disabling ? 'Disable account' : 'Enable account'}
        </SubmitButton>
      </div>
    </form>
  );
}
