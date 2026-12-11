import type { ReactNode } from 'react';
import { requireArea } from '@/lib/auth/session';

/** Everything under /s is for active students only; the proxy and every RPC check again. */
export default async function StudentLayout({ children }: { children: ReactNode }) {
  await requireArea('student');
  return children;
}
