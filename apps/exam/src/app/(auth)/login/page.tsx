import type { Metadata } from 'next';
import { PlaceholderPage } from '@/components/placeholder-page';

export const metadata: Metadata = { title: 'Sign in' };

export default function LoginPage() {
  return (
    <PlaceholderPage title="Sign in to your tests">
      <p className="text-ink-3">Google sign-in arrives in Phase 1.</p>
    </PlaceholderPage>
  );
}
