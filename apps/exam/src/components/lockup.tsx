import Image from 'next/image';
import logo from '@ace/ui/brand/logo.png';

/**
 * The ACE Institutes lockup: logo, condensed "ACE", red rule, "INSTITUTES" (mockup v3).
 * Its accessible name is its visible text ("ACE INSTITUTES Exams"), so a link around it needs no aria-label.
 */
export function Lockup({ product }: { product?: string }) {
  return (
    <span className="inline-flex items-center gap-2.5 text-ink">
      <Image src={logo} alt="" width={38} height={38} priority />
      <span className="flex flex-col border-l-2 border-brand pl-2 leading-none">
        <b className="font-display text-[25px] leading-[.82] font-extrabold">ACE</b>
        <span className="mt-1 text-[9.5px] font-semibold tracking-[.3em] text-brand-ink">INSTITUTES</span>
      </span>
      {product ? (
        <span className="ml-2 border-l border-line pl-3 text-[15px] font-medium text-ink-3">{product}</span>
      ) : null}
    </span>
  );
}
