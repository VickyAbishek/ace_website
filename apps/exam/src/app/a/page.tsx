import type { Metadata } from 'next';
import { PlaceholderPage } from '@/components/placeholder-page';

export const metadata: Metadata = { title: 'Admin dashboard' };

export default function AdminHome() {
  return <PlaceholderPage title="Admin dashboard" />;
}
