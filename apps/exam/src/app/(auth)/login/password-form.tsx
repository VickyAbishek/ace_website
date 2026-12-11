'use client';

import { useActionState } from 'react';
import { FormMessage } from '@/components/ui/form-message';
import { initialFormState } from '@/components/ui/form-state';
import { inputClass, labelClass } from '@/components/ui/styles';
import { SubmitButton } from '@/components/ui/submit-button';
import { passwordSignIn } from './actions';

/** Local/CI only: sign in as a seeded test user (TEST-PLAN §1). Never rendered in production. */
export function PasswordForm({ next }: { next: string | null }) {
  const [state, action] = useActionState(passwordSignIn, initialFormState);
  return (
    <form
      action={action}
      className="flex flex-col gap-3 rounded-[10px] border border-dashed border-line p-4"
      aria-label="Test sign-in"
    >
      <p className="text-xs font-semibold text-warn">Test sign-in (local and CI only)</p>
      <input type="hidden" name="next" value={next ?? ''} />
      <div>
        <label htmlFor="email" className={labelClass}>
          Email
        </label>
        <input id="email" name="email" type="email" autoComplete="username" required className={inputClass} />
      </div>
      <div>
        <label htmlFor="password" className={labelClass}>
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className={inputClass}
        />
      </div>
      <FormMessage state={state} />
      <SubmitButton variant="ink" pendingText="Signing in…">
        Sign in with password
      </SubmitButton>
    </form>
  );
}
