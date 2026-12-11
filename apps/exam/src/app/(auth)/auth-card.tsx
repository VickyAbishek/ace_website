import type { ReactNode } from 'react';

/** Centred card for the pending and disabled pages (mockup "pending", "rejected"). */
export function AuthCard({
  tone,
  icon,
  children,
}: {
  tone: 'info' | 'bad';
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <main id="main" className="grid min-h-svh place-items-center p-6">
      <div className="flex w-full max-w-[420px] flex-col gap-[18px] rounded-lg border border-line bg-surface p-8">
        <div
          aria-hidden="true"
          className={`grid size-12 place-items-center rounded-full ${tone === 'info' ? 'bg-info-50 text-info' : 'bg-bad-50 text-bad'}`}
        >
          {icon}
        </div>
        {children}
      </div>
    </main>
  );
}

export const HourglassIcon = (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
  >
    <path d="M6 2h12M6 22h12M7 2c0 5 10 7 10 10S7 17 7 22M17 2c0 5-10 7-10 10s10 5 10 10" />
  </svg>
);

export const BanIcon = (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
  >
    <circle cx="12" cy="12" r="9" />
    <path d="M5.6 5.6l12.8 12.8" />
  </svg>
);
