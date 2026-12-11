import type { ReactNode } from 'react';
import { StaffLayout } from '@/components/shell/staff-layout';

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <StaffLayout area="admin">{children}</StaffLayout>;
}
