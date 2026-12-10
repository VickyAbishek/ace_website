import type { Metadata } from 'next';
import { PlaceholderPage } from '@/components/placeholder-page';

export const metadata: Metadata = { title: 'Waiting for approval' };

export default function PendingPage() {
  return <PlaceholderPage title="Waiting for approval" />;
}
