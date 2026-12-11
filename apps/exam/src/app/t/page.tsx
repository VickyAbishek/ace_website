import type { Metadata } from 'next';
import { StaffDashboard } from '@/components/shell/staff-dashboard';
import { requireArea } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Dashboard' };

export default async function TeacherHome() {
  const me = await requireArea('staff');
  let pending: number | null = null;
  if (me.role === 'admin') {
    const supabase = await createClient();
    const { count } = await supabase
      .from('people')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending');
    pending = count ?? 0;
  }
  return <StaffDashboard firstName={(me.fullName ?? '').split(' ')[0] ?? ''} pendingCount={pending} />;
}
