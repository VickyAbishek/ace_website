import type { ReactNode } from 'react';
import { Topbar } from '@/components/shell/topbar';
import { requireArea } from '@/lib/auth/session';

/** Dashboard, instructions and results share the top bar. The exam screen has its own layout. */
export default async function StudentHomeLayout({ children }: { children: ReactNode }) {
  const me = await requireArea('student');
  return (
    <div className="flex min-h-svh flex-col">
      <Topbar name={me.fullName ?? 'Student'} role="student" home="/s" />
      <main
        id="main"
        className="mx-auto flex w-full max-w-5xl flex-col gap-[18px] px-4 pt-[18px] pb-10 md:px-7 md:pt-6"
      >
        {children}
      </main>
    </div>
  );
}
