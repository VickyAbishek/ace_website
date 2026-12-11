/** The builder's five steps (PLAN §8.5). Shared by the server page (step from the URL) and the client builder. */
export type BuilderStep = 'details' | 'questions' | 'rules' | 'assign' | 'review';

export const STEPS: readonly { id: BuilderStep; label: string }[] = [
  { id: 'details', label: 'Details' },
  { id: 'questions', label: 'Questions' },
  { id: 'rules', label: 'Rules' },
  { id: 'assign', label: 'Assign' },
  { id: 'review', label: 'Review & publish' },
];

export function stepFrom(raw: string | undefined): BuilderStep {
  return STEPS.find((s) => s.id === raw)?.id ?? 'questions';
}
