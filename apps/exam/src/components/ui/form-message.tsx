import type { FormState } from './form-state';
import { Alert } from './alert';

export function FormMessage({ state }: { state: FormState }) {
  if (!state) return null;
  return (
    <Alert tone={state.ok ? 'ok' : 'err'} live>
      <span>{state.message}</span>
    </Alert>
  );
}
