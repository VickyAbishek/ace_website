import Link from 'next/link';
import { Lockup } from '@/components/lockup';
import { chipClass } from '@/components/ui/styles';
import type { Role } from '@/lib/auth/routes';
import { SignOutButton } from './sign-out-button';

const ROLE_LABEL: Record<Role, { text: string; tone: 'ok' | 'info' | 'brand' }> = {
  student: { text: 'Student', tone: 'ok' },
  teacher: { text: 'Teacher', tone: 'info' },
  admin: { text: 'Admin', tone: 'brand' },
};

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function Topbar({ name, role, home }: { name: string; role: Role; home: string }) {
  const staff = role !== 'student';
  return (
    <header className="flex h-[60px] items-center gap-3.5 border-b border-line bg-surface px-3.5 sm:px-5">
      <Link href={home} className="no-underline">
        <Lockup product={staff ? 'Exams · Staff' : 'Exams'} />
      </Link>
      <span className="flex-1" />
      <div className="flex items-center gap-2.5 text-[13px]">
        <span className="hidden font-medium sm:inline">{name}</span>
        <span className={chipClass(ROLE_LABEL[role].tone)}>{ROLE_LABEL[role].text}</span>
        <span
          aria-hidden="true"
          className="grid size-[34px] place-items-center rounded-full bg-navy-2 text-xs font-semibold text-white"
        >
          {initials(name)}
        </span>
        <SignOutButton />
      </div>
    </header>
  );
}
