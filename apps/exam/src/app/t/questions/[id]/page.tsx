import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { Alert } from '@/components/ui/alert';
import { requireArea } from '@/lib/auth/session';
import { messageForCode } from '@/lib/errors';
import { mediaNamesIn } from '@/lib/questions/media';
import { loadQuestionForEdit, loadTaxonomy, signMedia } from '@/lib/questions/queries';
import { QuestionEditor } from '../question-editor';

export const metadata: Metadata = { title: 'Question' };

export default async function QuestionPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  await requireArea('staff');
  const { id } = await params;
  if (!z.guid().safeParse(id).success) notFound();
  const flags = await searchParams;
  const [question, taxonomy] = await Promise.all([loadQuestionForEdit(id), loadTaxonomy()]);

  if ('error' in question) {
    if (question.error === 'NOT_FOUND') notFound();
    return (
      <>
        <Alert tone="err">{messageForCode(question.error)}</Alert>
        <Link href="/t/questions">Back to the question bank</Link>
      </>
    );
  }

  const p = question.payload;
  const mediaUrls = await signMedia(
    mediaNamesIn(
      p.stem,
      p.stem_ta,
      p.explanation,
      p.explanation_ta,
      ...(p.options ?? []).flatMap((o) => [o.text, o.text_ta]),
    ),
  );

  return (
    <>
      {flags.saved ? <Alert tone="ok">Question saved as Q-{question.number}.</Alert> : null}
      {flags.copied ? (
        <Alert tone="ok">This is your copy, Q-{question.number}. Edit it as you like.</Alert>
      ) : null}
      <QuestionEditor
        key={`${question.question_id}-${question.version_no}`}
        questionId={question.question_id}
        number={question.number}
        versionNo={question.version_no}
        inUse={question.in_use}
        canEdit={question.can_edit}
        archived={question.archived}
        initial={p}
        taxonomy={taxonomy}
        mediaUrls={mediaUrls}
      />
    </>
  );
}
