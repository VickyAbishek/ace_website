import type { Metadata } from 'next';
import { requireArea } from '@/lib/auth/session';
import { loadTaxonomy } from '@/lib/questions/queries';
import { ImportWizard } from './import-wizard';

export const metadata: Metadata = { title: 'Import questions' };

export default async function ImportQuestionsPage() {
  const me = await requireArea('staff');
  const taxonomy = await loadTaxonomy();
  return <ImportWizard taxonomy={taxonomy} isAdmin={me.role === 'admin'} />;
}
