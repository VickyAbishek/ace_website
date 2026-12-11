import type { Metadata } from 'next';
import Link from 'next/link';
import { requireArea } from '@/lib/auth/session';
import { ImportWizard } from './import-wizard';

export const metadata: Metadata = { title: 'Add people from CSV' };

export default async function ImportPeoplePage() {
  await requireArea('admin');
  return (
    <>
      <div>
        <Link href="/a/people" className="text-sm text-ink-3 underline">
          People
        </Link>
        <h1 className="mt-1 font-serif text-[28px] leading-tight font-bold tracking-tight">
          Add people from CSV
        </h1>
      </div>
      <ImportWizard />
    </>
  );
}
