import type { Metadata } from 'next';
import { requireArea } from '@/lib/auth/session';
import { emptyQuestion } from '@/lib/questions/payload';
import { loadTaxonomy } from '@/lib/questions/queries';
import { QuestionEditor } from '../question-editor';

export const metadata: Metadata = { title: 'New question' };

export default async function NewQuestionPage() {
  await requireArea('staff');
  const taxonomy = await loadTaxonomy();
  return (
    <QuestionEditor
      questionId={null}
      number={null}
      versionNo={1}
      inUse={false}
      canEdit
      archived={false}
      initial={emptyQuestion(taxonomy.subjects.length === 1 ? taxonomy.subjects[0]!.id : '')}
      taxonomy={taxonomy}
      mediaUrls={{}}
    />
  );
}
