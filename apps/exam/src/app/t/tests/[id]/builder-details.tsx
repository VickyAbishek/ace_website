'use client';

import { inputClass, labelClass, panelClass, selectClass, textareaClass } from '@/components/ui/styles';
import type { DetailsInput } from '@/lib/tests/draft';

interface Props {
  value: DetailsInput;
  categories: { id: string; name: string }[];
  onChange: (v: DetailsInput) => void;
}

/** Step 1: what the test is called, which exam it prepares for, and what students read before starting. */
export function DetailsStep({ value, categories, onChange }: Props) {
  const set = <K extends keyof DetailsInput>(k: K, v: DetailsInput[K]) => onChange({ ...value, [k]: v });
  return (
    <div className={`${panelClass} flex max-w-[760px] flex-col gap-4 p-5`}>
      <label>
        <span className={labelClass}>Title</span>
        <input
          className={inputClass}
          value={value.title}
          maxLength={200}
          required
          onChange={(e) => set('title', e.target.value)}
        />
      </label>
      <label>
        <span className={labelClass}>Exam category</span>
        <select
          className={selectClass}
          value={value.category_id ?? ''}
          onChange={(e) => set('category_id', e.target.value || null)}
        >
          <option value="">None</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span className={labelClass}>Description (staff only)</span>
        <textarea
          className={textareaClass}
          rows={2}
          maxLength={2000}
          value={value.description}
          onChange={(e) => set('description', e.target.value)}
        />
      </label>
      <label>
        <span className={labelClass}>Instructions for students</span>
        <textarea
          className={textareaClass}
          rows={6}
          maxLength={10000}
          value={value.instructions}
          placeholder="Shown before the test starts. Markdown and maths ($…$) work here."
          onChange={(e) => set('instructions', e.target.value)}
        />
      </label>
    </div>
  );
}
