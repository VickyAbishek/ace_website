'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

/** Give up after this long, so a cancelled or failed navigation never leaves the bar stuck. */
const SAFETY_MS = 20_000;

/** A link click that will start an in-app navigation (not a new tab, a download or the same address). */
export function isInAppNavigation(event: MouseEvent, origin: string, current: string): boolean {
  if (event.button !== 0) return false;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
  const target = event.target instanceof Element ? event.target.closest('a[href]') : null;
  if (!(target instanceof HTMLAnchorElement)) return false;
  if (target.target && target.target !== '_self') return false;
  if (target.hasAttribute('download')) return false;
  const url = new URL(target.href, origin);
  if (url.origin !== origin) return false;
  return url.pathname + url.search !== current;
}

/** Where a GET form will go: its action plus its fields as the query (what next/form navigates to). */
export function formTarget(form: HTMLFormElement): string {
  const url = new URL(form.action, window.location.origin);
  const params = new URLSearchParams();
  new FormData(form).forEach((value, key) => {
    if (typeof value === 'string') params.append(key, value);
  });
  const query = params.toString();
  return url.pathname + (query ? `?${query}` : '');
}

/**
 * The thin bar under the top edge while the next page loads (every link and search form in the app).
 * It starts on the click and stops when the address changes, which is when the new page is on screen.
 */
export function NavigationProgress() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const address = search ? `${pathname}?${search}` : pathname;
  // The address the navigation started from. Once the address differs, the new page is on screen: clear it
  // during render (React's pattern for reacting to a changed value) rather than in an effect.
  const [from, setFrom] = useState<string | null>(null);
  if (from !== null && from !== address) setFrom(null);
  const active = from !== null;

  // The listeners below are attached once, so they read the current address through a ref.
  const addressRef = useRef(address);
  useEffect(() => {
    addressRef.current = address;
  }, [address]);

  useEffect(() => {
    const current = () => window.location.pathname + window.location.search;
    const onClick = (e: MouseEvent) => {
      if (isInAppNavigation(e, window.location.origin, current())) setFrom(addressRef.current);
    };
    const onSubmit = (e: SubmitEvent) => {
      const form = e.target instanceof HTMLFormElement ? e.target : null;
      // Only forms that change the address (search and filter forms marked data-navigates). In-page searches
      // handle submit themselves and action forms show their own button spinner, so they never start the bar.
      if (form?.hasAttribute('data-navigates') && formTarget(form) !== current()) setFrom(addressRef.current);
    };
    // Capture phase: <Link> and next/form call preventDefault in React's handler, which runs before a
    // bubbling document listener would, so only a capturing listener still sees the original click.
    document.addEventListener('click', onClick, true);
    document.addEventListener('submit', onSubmit, true);
    return () => {
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('submit', onSubmit, true);
    };
  }, []);

  useEffect(() => {
    if (!active) return;
    const t = window.setTimeout(() => setFrom(null), SAFETY_MS);
    return () => window.clearTimeout(t);
  }, [active]);

  if (!active) return null;
  return (
    <div
      role="progressbar"
      aria-label="Loading page"
      className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px] overflow-hidden"
    >
      <div className="ace-nav-progress h-full w-full origin-left scale-x-90 bg-brand-700" />
    </div>
  );
}
