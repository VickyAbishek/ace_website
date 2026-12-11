import type { Tone } from '@/components/ui/styles';
import type { TestPhase } from '@/lib/tests/draft';

/** How each phase of a test reads in lists and headers. */
export const PHASE_CHIP: Record<TestPhase, { label: string; tone: Tone }> = {
  draft: { label: 'Draft', tone: 'neutral' },
  scheduled: { label: 'Scheduled', tone: 'info' },
  open: { label: 'Open now', tone: 'ok' },
  closed: { label: 'Closed', tone: 'warn' },
  archived: { label: 'Archived', tone: 'neutral' },
};
