/**
 * The exam screen's answer model: what the student has done to each item, the palette state that follows,
 * and the payload `student_save_answers` takes. Correctness is never known here (PLAN §6.14).
 */

export type QuestionType = 'single' | 'multiple' | 'numeric';

export interface PaperOption {
  id: string;
  text: string;
  text_ta: string | null;
}

export interface PaperItem {
  id: string;
  section_id: string;
  type: QuestionType;
  stem: string;
  stem_ta: string | null;
  options: PaperOption[];
  media: string[];
  marks: number;
  negative_marks: number;
}

export interface PaperSection {
  id: string;
  title: string;
  instructions: string | null;
}

export interface Answer {
  selected: string[];
  numeric: string | null;
  notKnown: boolean;
  marked: boolean;
}

export const EMPTY_ANSWER: Answer = { selected: [], numeric: null, notKnown: false, marked: false };

export type ItemState = 'not_visited' | 'not_answered' | 'answered' | 'marked' | 'answered_marked';

export const STATE_LABEL: Record<ItemState, string> = {
  answered: 'Answered',
  not_answered: 'Not answered',
  not_visited: 'Not visited',
  marked: 'Marked for review',
  answered_marked: 'Answered and marked (counts)',
};

export interface SavePayload {
  item_id: string;
  selected: string[] | null;
  numeric: string | null;
  not_known: boolean;
  marked: boolean;
  time_ms: number;
}

export function isAnswered(a: Answer | undefined): boolean {
  if (!a) return false;
  return a.notKnown || a.selected.length > 0 || (a.numeric !== null && a.numeric.trim() !== '');
}

export function itemState(a: Answer | undefined, visited: boolean): ItemState {
  const answered = isAnswered(a);
  if (answered && a?.marked) return 'answered_marked';
  if (answered) return 'answered';
  if (a?.marked) return 'marked';
  return visited || a ? 'not_answered' : 'not_visited';
}

export type Summary = Record<ItemState, number>;

export function summarise(
  items: readonly PaperItem[],
  answers: Readonly<Record<string, Answer>>,
  visited: ReadonlySet<string>,
): Summary {
  const out: Summary = { answered: 0, answered_marked: 0, marked: 0, not_answered: 0, not_visited: 0 };
  for (const it of items) out[itemState(answers[it.id], visited.has(it.id))] += 1;
  return out;
}

/** Index of the first unanswered (not answered or not visited) or marked item, or -1. */
export function firstWhere(
  items: readonly PaperItem[],
  answers: Readonly<Record<string, Answer>>,
  visited: ReadonlySet<string>,
  kind: 'unanswered' | 'marked',
): number {
  return items.findIndex((it) => {
    const s = itemState(answers[it.id], visited.has(it.id));
    return kind === 'marked' ? s === 'marked' || s === 'answered_marked' : !isAnswered(answers[it.id]);
  });
}

/** Items with no answer at all ("Answer not known" is an answer): each costs the blank penalty on TNPSC tests. */
export function blankCount(items: readonly PaperItem[], answers: Readonly<Record<string, Answer>>): number {
  return items.filter((it) => !isAnswered(answers[it.id])).length;
}

export function toSavePayload(itemId: string, a: Answer, timeMs: number): SavePayload {
  const numeric = a.numeric?.trim() ? a.numeric.trim() : null;
  return {
    item_id: itemId,
    selected: a.selected.length ? [...a.selected] : null,
    numeric,
    not_known: a.notKnown,
    marked: a.marked,
    time_ms: Math.max(0, Math.round(timeMs)),
  };
}

/** The server's saved rows, back into the screen's model (after a refresh or on another device). */
export function fromSaved(
  saved: readonly {
    item_id: string;
    selected: string[] | null;
    numeric: string | null;
    not_known: boolean;
    marked: boolean;
  }[],
): Record<string, Answer> {
  return Object.fromEntries(
    saved.map((s) => [
      s.item_id,
      { selected: s.selected ?? [], numeric: s.numeric, notKnown: s.not_known, marked: s.marked },
    ]),
  );
}
