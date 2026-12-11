'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/**
 * Re-checks the server every `seconds` and when the tab regains focus (AUTH-09). The page itself
 * redirects once the person is approved, so no re-login is needed.
 */
export function AutoRefresh({ seconds }: { seconds: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = window.setInterval(() => router.refresh(), seconds * 1000);
    const onFocus = () => router.refresh();
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', onFocus);
    };
  }, [router, seconds]);
  return null;
}
