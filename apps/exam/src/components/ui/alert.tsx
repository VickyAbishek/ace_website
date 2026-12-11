import type { ReactNode } from 'react';

type AlertTone = 'info' | 'warn' | 'err' | 'ok';
const TONES: Record<AlertTone, string> = {
  info: 'bg-info-50 text-[#163A86]',
  warn: 'bg-warn-50 text-[#5E2F03]',
  err: 'bg-bad-50 text-[#8A1C16]',
  ok: 'bg-ok-50 text-[#0E4F2B]',
};

export function Alert({
  tone = 'info',
  children,
  live = false,
}: {
  tone?: AlertTone;
  children: ReactNode;
  live?: boolean;
}) {
  return (
    <div
      className={`flex items-start gap-2.5 rounded-[8px] px-3.5 py-2.5 text-[13px] ${TONES[tone]}`}
      role={live ? (tone === 'err' ? 'alert' : 'status') : undefined}
    >
      {children}
    </div>
  );
}
