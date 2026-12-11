import type { ReactNode } from 'react';
import { StaffLayout } from '@/components/shell/staff-layout';

export default function TeacherLayout({ children }: { children: ReactNode }) {
  return <StaffLayout area="staff">{children}</StaffLayout>;
}
