import { Lockup } from './lockup';

/** Phase 0 shell: every route exists and renders; real screens arrive phase by phase (PLAN §9). */
export function PlaceholderPage({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-5 py-10">
      <Lockup product="Exams" />
      <h1 className="font-serif text-3xl font-bold tracking-tight">{title}</h1>
      {children}
    </main>
  );
}
