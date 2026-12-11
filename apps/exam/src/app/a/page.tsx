import type { Metadata } from 'next';
import { StaffDashboard } from '@/components/shell/staff-dashboard';
import { requireArea } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Admin dashboard' };

export default async function AdminHome() {
  const me = await requireArea('admin');
  const supabase = await createClient();
  const { count } = await supabase
    .from('people')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'pending');
  return <StaffDashboard firstName={(me.fullName ?? '').split(' ')[0] ?? ''} pendingCount={count ?? 0} />;
}
