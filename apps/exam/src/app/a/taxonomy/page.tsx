import type { Metadata } from 'next';
import { chipClass, panelClass } from '@/components/ui/styles';
import { requireArea } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { ArchiveToggle, CategoryForm, SubjectForm, TopicForm } from './taxonomy-forms';

export const metadata: Metadata = { title: 'Categories and topics' };

/** Exam categories and the subject/topic syllabus (PLAN §8.2). Archived items stay linked but leave the pickers. */
export default async function TaxonomyPage() {
  await requireArea('admin');
  const supabase = await createClient();
  const [categories, subjects] = await Promise.all([
    supabase.from('exam_categories').select('id, name, short_name, vertical, archived_at').order('position'),
    supabase.from('subjects').select('id, name, archived_at, topics(id, name, archived_at)').order('name'),
  ]);

  return (
    <>
      <h1 className="font-serif text-[28px] leading-tight font-bold tracking-tight">Categories and topics</h1>

      <section className={`${panelClass} overflow-hidden`} aria-labelledby="categories">
        <div className="border-b border-line-2 px-[18px] py-3.5">
          <h2 id="categories" className="text-base font-semibold">
            Exam categories
          </h2>
          <p className="text-sm text-ink-3">Which exam a batch and its students are preparing for.</p>
        </div>
        <ul className="divide-y divide-line-2">
          {(categories.data ?? []).map((c) => (
            <li
              key={c.id}
              className={`flex flex-wrap items-center gap-2 px-[18px] py-2.5 ${c.archived_at ? 'opacity-60' : ''}`}
            >
              <div className="flex-1">
                <CategoryForm category={c} />
              </div>
              {c.archived_at ? <span className={chipClass()}>Archived</span> : null}
              <ArchiveToggle
                table="exam_categories"
                id={c.id}
                archived={Boolean(c.archived_at)}
                label={c.name}
              />
            </li>
          ))}
        </ul>
        <div className="border-t border-line bg-sunk p-[18px]">
          <CategoryForm />
        </div>
      </section>

      <section className={`${panelClass} overflow-hidden`} aria-labelledby="subjects">
        <div className="border-b border-line-2 px-[18px] py-3.5">
          <h2 id="subjects" className="text-base font-semibold">
            Subjects and topics
          </h2>
          <p className="text-sm text-ink-3">The syllabus questions are filed under.</p>
        </div>
        {(subjects.data ?? []).length === 0 ? (
          <p className="p-5 text-sm text-ink-3">No subjects yet. Add one below.</p>
        ) : null}
        <ul className="divide-y divide-line">
          {(subjects.data ?? []).map((s) => (
            <li
              key={s.id}
              className={`flex flex-col gap-3 px-[18px] py-4 ${s.archived_at ? 'opacity-60' : ''}`}
            >
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex-1">
                  <SubjectForm subject={s} />
                </div>
                {s.archived_at ? <span className={chipClass()}>Archived</span> : null}
                <ArchiveToggle table="subjects" id={s.id} archived={Boolean(s.archived_at)} label={s.name} />
              </div>
              <ul className="flex flex-wrap gap-2" aria-label={`Topics in ${s.name}`}>
                {[...s.topics]
                  .sort((a, b) => a.name.localeCompare(b.name))
                  .map((t) => (
                    <li
                      key={t.id}
                      className={`flex items-center gap-1 rounded-full border border-line py-0.5 pr-1 pl-3 text-sm ${t.archived_at ? 'text-ink-4 line-through' : ''}`}
                    >
                      {t.name}
                      <ArchiveToggle
                        table="topics"
                        id={t.id}
                        archived={Boolean(t.archived_at)}
                        label={t.name}
                      />
                    </li>
                  ))}
              </ul>
              {s.archived_at ? null : <TopicForm subjectId={s.id} subjectName={s.name} />}
            </li>
          ))}
        </ul>
        <div className="border-t border-line bg-sunk p-[18px]">
          <SubjectForm />
        </div>
      </section>
    </>
  );
}
