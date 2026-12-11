/**
 * Class recipes for the approved mockup's controls (DESIGN-DIRECTION, mockup v3).
 * Plain functions so a <button>, a <Link> and a <label> can share one look.
 */
type ButtonVariant = 'default' | 'primary' | 'ink' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

const BUTTON_BASE =
  'inline-flex items-center justify-center gap-2 rounded-[8px] border font-semibold whitespace-nowrap no-underline ' +
  'transition-[transform,background-color] duration-150 active:scale-[.97] disabled:pointer-events-none disabled:opacity-50 ' +
  'aria-disabled:pointer-events-none aria-disabled:opacity-50 cursor-pointer';

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  default: 'border-line bg-surface text-ink hover:bg-sunk',
  primary: 'border-brand-700 bg-brand-700 text-white hover:bg-brand-ink',
  ink: 'border-ink bg-ink text-white hover:bg-navy-2',
  ghost: 'border-transparent bg-transparent text-ink-2 hover:bg-sunk',
  danger: 'border-bad bg-bad text-white hover:bg-brand-ink',
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: 'min-h-[34px] px-3 text-[12.5px]',
  md: 'min-h-10 px-4 text-[13.5px]',
  lg: 'min-h-12 px-[22px] text-[15px]',
};

export function buttonClass(variant: ButtonVariant = 'default', size: ButtonSize = 'md', extra = ''): string {
  return `${BUTTON_BASE} ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]} ${extra}`.trim();
}

/** Inputs without a width, for small fixed-width boxes (marks, days): add w-16 etc. yourself. */
export const inputBaseClass =
  'min-h-10 rounded-[8px] border border-line bg-surface px-3 text-sm text-ink placeholder:text-ink-4 ' +
  'aria-invalid:border-bad';
export const inputClass = `${inputBaseClass} w-full`;
export const selectClass = `${inputClass} pr-8`;
export const textareaClass = `${inputClass} py-2.5 leading-relaxed`;
export const labelClass = 'mb-1.5 block text-[12.5px] font-semibold text-ink-2';

type Tone = 'neutral' | 'ok' | 'warn' | 'bad' | 'info' | 'flag' | 'brand';
const CHIP_TONES: Record<Tone, string> = {
  neutral: 'bg-line-2 text-ink-2',
  ok: 'bg-ok-50 text-ok',
  warn: 'bg-warn-50 text-warn',
  bad: 'bg-bad-50 text-bad',
  info: 'bg-info-50 text-info',
  flag: 'bg-flag-50 text-flag',
  brand: 'bg-brand-50 text-brand-ink', // brand-700 on brand-50 is 4.0:1; brand-ink is 4.67:1 (WCAG AA)
};
export function chipClass(tone: Tone = 'neutral'): string {
  return `inline-flex items-center gap-1 whitespace-nowrap rounded-full px-[9px] py-0.5 text-xs font-semibold ${CHIP_TONES[tone]}`;
}
export type { Tone };

export const panelClass = 'rounded-md border border-line bg-surface';
export const tableClass =
  'w-full border-collapse text-sm [&_th]:border-b [&_th]:border-line [&_th]:bg-sunk [&_th]:px-4 [&_th]:py-2.5 ' +
  '[&_th]:text-left [&_th]:text-xs [&_th]:font-semibold [&_th]:text-ink-3 [&_td]:border-b [&_td]:border-line-2 ' +
  '[&_td]:px-4 [&_td]:py-3 [&_td]:align-middle [&_tr:last-child_td]:border-b-0';
