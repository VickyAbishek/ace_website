'use client';

import { useState, useTransition } from 'react';

/**
 * One transition shared by several buttons, remembering which one started it, so only that button shows
 * the spinner (aria-busy) while every button stays disabled until the work is done.
 */
export function useBusyAction<K extends string>() {
  const [pending, startTransition] = useTransition();
  const [current, setCurrent] = useState<K | null>(null);

  const run = (key: K, work: () => Promise<void>) => {
    setCurrent(key);
    startTransition(work);
  };

  /** True while the action started by `key` is still running. */
  const isBusy = (key: K): boolean => pending && current === key;

  return { pending, run, isBusy };
}
