import type { ReactNode } from 'react';
import { panelClass } from './styles';

/**
 * Grey placeholders shown while a page loads (each route's loading.tsx). They copy the real page's
 * shape, so nothing jumps when the content arrives. Screen readers hear one "Loading…" per page.
 */

export function Skeleton({ className = '' }: { className?: string }) {
  return <span aria-hidden className={`ace-skeleton block rounded-[6px] bg-sunk ${className}`.trim()} />;
}

function Loading({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-[18px]">
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

function Header({ actions = 1 }: { actions?: number }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-7 w-64 max-w-full" />
      </div>
      <div className="flex gap-2">
        {Array.from({ length: actions }, (_, i) => (
          <Skeleton key={i} className="h-10 w-28" />
        ))}
      </div>
    </div>
  );
}

function Rows({ rows }: { rows: number }) {
  return (
    <div className={`${panelClass} flex flex-col divide-y divide-line`}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4 px-4 py-3.5">
          <Skeleton className="h-4 flex-1" />
          <Skeleton className="hidden h-4 w-24 sm:block" />
          <Skeleton className="hidden h-4 w-20 md:block" />
          <Skeleton className="h-6 w-16" />
        </div>
      ))}
    </div>
  );
}

/** A list page: title, a filter row and a table (questions, tests, people, results, audit). */
export function ListSkeleton({ label = 'Loading…', rows = 8 }: { label?: string; rows?: number }) {
  return (
    <Loading label={label}>
      <Header />
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-10 w-36" />
        <Skeleton className="h-10 w-36" />
      </div>
      <Rows rows={rows} />
    </Loading>
  );
}

/** A dashboard: a row of number tiles, then cards. */
export function DashboardSkeleton({ label = 'Loading your dashboard…' }: { label?: string }) {
  return (
    <Loading label={label}>
      <Header actions={0} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className={`${panelClass} flex flex-col gap-2 p-4`}>
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-7 w-12" />
          </div>
        ))}
      </div>
      <Rows rows={4} />
    </Loading>
  );
}

/** A detail or editor page: header, then a wide panel beside a narrow one. */
export function DetailSkeleton({ label = 'Loading…' }: { label?: string }) {
  return (
    <Loading label={label}>
      <Header actions={2} />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className={`${panelClass} flex flex-col gap-4 p-[18px]`}>
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-24 w-full" />
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
        <div className={`${panelClass} flex flex-col gap-3 p-[18px]`}>
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      </div>
    </Loading>
  );
}

/** A student's test or result: a summary card and a column of question blocks. */
export function CardsSkeleton({ label = 'Loading…' }: { label?: string }) {
  return (
    <Loading label={label}>
      <Header actions={0} />
      <div className={`${panelClass} flex flex-col gap-3 p-[18px]`}>
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
      </div>
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className={`${panelClass} flex flex-col gap-3 p-[18px]`}>
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ))}
    </Loading>
  );
}
