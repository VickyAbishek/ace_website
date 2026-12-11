import type { ReactNode } from 'react';
import { requireArea } from '@/lib/auth/session';
import { homePathFor } from '@/lib/auth/routes';
import { createClient } from '@/lib/supabase/server';
import { StaffNav } from './staff-nav';
import { Topbar } from './topbar';

/** Chrome for /t and /a: topbar plus the navy side nav (mockup t-dash, a-people). */
export async function StaffLayout({ area, children }: { area: 'staff' | 'admin'; children: ReactNode }) {
  const me = await requireArea(area);
  const isAdmin = me.role === 'admin';
  let pendingCount = 0;
  if (isAdmin) {
    const supabase = await createClient();
    const { count } = await supabase
      .from('people')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending');
    pendingCount = count ?? 0;
  }

  return (
    <div className="flex min-h-svh flex-col">
      <Topbar name={me.fullName ?? 'Staff'} role={me.role} home={homePathFor(me)} />
      <div className="grid flex-1 grid-cols-1 md:grid-cols-[220px_minmax(0,1fr)]">
        <StaffNav isAdmin={isAdmin} pendingCount={pendingCount} />
        <main
          id="main"
          className="flex min-w-0 flex-col gap-[18px] px-4 pt-[18px] pb-8 md:px-7 md:pt-6 md:pb-10"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
