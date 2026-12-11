import { signOut } from '@/app/auth/actions';
import { buttonClass } from '@/components/ui/styles';

export function SignOutButton({
  label = 'Sign out',
  variant = 'ghost',
}: {
  label?: string;
  variant?: 'ghost' | 'default';
}) {
  return (
    <form action={signOut}>
      <button type="submit" className={buttonClass(variant, 'sm')}>
        {label}
      </button>
    </form>
  );
}
