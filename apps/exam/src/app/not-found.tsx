import Link from 'next/link';
import { PlaceholderPage } from '@/components/placeholder-page';

export default function NotFound() {
  return (
    <PlaceholderPage title="Page not found">
      <p className="text-ink-3">
        This page doesn&apos;t exist.{' '}
        <Link className="text-brand-ink underline" href="/">
          Go to your tests
        </Link>
        .
      </p>
    </PlaceholderPage>
  );
}
