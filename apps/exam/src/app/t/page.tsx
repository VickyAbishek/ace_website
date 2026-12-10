import type { Metadata } from 'next';
import { PlaceholderPage } from '@/components/placeholder-page';

export const metadata: Metadata = { title: 'Staff dashboard' };

export default function StaffHome() {
  return <PlaceholderPage title="Staff dashboard" />;
}
