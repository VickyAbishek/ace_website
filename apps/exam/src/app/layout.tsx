import type { Metadata, Viewport } from 'next';
import { Suspense } from 'react';
import { NavigationProgress } from '@/components/shell/navigation-progress';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'ACE Institutes Exams', template: '%s · ACE Institutes Exams' },
  description: 'Online tests for ACE Institutes students.',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: '#1A2950' };

// Every page renders per request: the CSP nonce changes each time, and user data is never cached.
export const dynamic = 'force-dynamic';

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        {/* useSearchParams needs a Suspense boundary; the bar itself never suspends anything else. */}
        <Suspense fallback={null}>
          <NavigationProgress />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
