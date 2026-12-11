import type { QuestionBrief } from './draft';

/** What pick_questions returns (TST-08, TST-11). */
export interface PickResult {
  requested: number;
  matching: number;
  fresh: number;
  repeats: number;
  questions: QuestionBrief[];
}

export interface PickSummary {
  tone: 'ok' | 'warn' | 'err';
  message: string;
}

const qs = (n: number) => `${n} ${n === 1 ? 'question' : 'questions'}`;

/**
 * One sentence for the smart-pick panel: how many were found, how many are repeats, and why fewer than
 * asked when the bank is short (TST-08: "shows how many are available").
 */
export function describePick(r: PickResult): PickSummary {
  const got = r.questions.length;
  if (r.matching === 0) {
    return { tone: 'err', message: 'No questions match these filters. Widen the topic or difficulty.' };
  }
  if (got < r.requested) {
    return {
      tone: 'warn',
      message: `Only ${qs(r.matching)} match these filters, so ${got === 1 ? 'it was' : `all ${got} were`} picked.${
        r.repeats > 0 ? ` ${r.repeats} of them ${r.repeats === 1 ? 'is a repeat' : 'are repeats'}.` : ''
      }`,
    };
  }
  if (r.repeats > 0) {
    return {
      tone: 'warn',
      message: `Only ${r.fresh} unused ${r.fresh === 1 ? 'question matches' : 'questions match'}. Added ${r.repeats} ${
        r.repeats === 1 ? 'repeat' : 'repeats'
      }, the least recently used.`,
    };
  }
  return { tone: 'ok', message: `Picked ${qs(got)}, none used recently.` };
}
