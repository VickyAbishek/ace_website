import type { Metadata } from 'next';
import { StaffDashboard } from '@/components/shell/staff-dashboard';
import { requireArea } from '@/lib/auth/session';
import { loadStaffDashboard } from '@/lib/results/queries';

export const metadata: Metadata = { title: 'Dashboard' };

export default async function TeacherHome() {
  const me = await requireArea('staff');
  const { data } = await loadStaffDashboard();
  return <StaffDashboard firstName={(me.fullName ?? '').split(' ')[0] ?? ''} data={data} />;
}
