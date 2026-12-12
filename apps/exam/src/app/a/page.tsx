import type { Metadata } from 'next';
import { StaffDashboard } from '@/components/shell/staff-dashboard';
import { requireArea } from '@/lib/auth/session';
import { loadStaffDashboard } from '@/lib/results/queries';

export const metadata: Metadata = { title: 'Admin dashboard' };

export default async function AdminHome() {
  const me = await requireArea('admin');
  const { data } = await loadStaffDashboard();
  return <StaffDashboard firstName={(me.fullName ?? '').split(' ')[0] ?? ''} data={data} />;
}
