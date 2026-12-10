import type { Metadata } from 'next';
import { PlaceholderPage } from '@/components/placeholder-page';

export const metadata: Metadata = { title: 'Student dashboard' };

export default function StudentHome() {
  return <PlaceholderPage title="Student dashboard" />;
}
