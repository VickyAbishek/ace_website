import type { Metadata } from 'next';
import { requireArea } from '@/lib/auth/session';
import { loadTaxonomy } from '@/lib/questions/queries';
import { NewTestForm } from './new-test-form';

export const metadata: Metadata = { title: 'New test' };

export default async function NewTestPage() {
  await requireArea('staff');
  const taxonomy = await loadTaxonomy();
  return (
    <>
      <h1 className="font-serif text-[28px] leading-tight font-bold tracking-tight">New test</h1>
      <NewTestForm categories={taxonomy.categories} />
    </>
  );
}
