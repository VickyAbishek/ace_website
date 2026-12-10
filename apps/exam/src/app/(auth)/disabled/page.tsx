import type { Metadata } from 'next';
import { PlaceholderPage } from '@/components/placeholder-page';

export const metadata: Metadata = { title: 'Not approved' };

export default function DisabledPage() {
  return <PlaceholderPage title="Not approved" />;
}
