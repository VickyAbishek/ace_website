'use client';

import { type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { buttonClass } from './styles';

type Props = {
  trigger: ReactNode;
  triggerVariant?: Parameters<typeof buttonClass>[0];
  triggerSize?: Parameters<typeof buttonClass>[1];
  title: string;
  children: (close: () => void) => ReactNode;
};

/**
 * Modal built on the native <dialog>: focus trap, Escape to close and the inert background come
 * from the browser, so it stays accessible without a UI library.
 */
export function Dialog({ trigger, triggerVariant = 'default', triggerSize = 'sm', title, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const titleId = useId();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  const close = () => setOpen(false);

  return (
    <>
      <button
        type="button"
        className={buttonClass(triggerVariant, triggerSize)}
        onClick={() => setOpen(true)}
      >
        {trigger}
      </button>
      <dialog
        ref={ref}
        aria-labelledby={titleId}
        onClose={close}
        className="m-auto w-[min(460px,calc(100vw-32px))] rounded-lg text-left border border-ink bg-surface p-0 text-ink shadow-[0_12px_32px_rgba(15,30,61,.18)] backdrop:bg-ink/40"
      >
        {open ? (
          <div className="flex flex-col gap-4 p-5">
            <h2 id={titleId} className="font-serif text-xl font-bold">
              {title}
            </h2>
            {children(close)}
          </div>
        ) : null}
      </dialog>
    </>
  );
}
