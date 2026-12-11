import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireArea } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { ExamScreen } from './exam-screen';

export const metadata: Metadata = { title: 'Test in progress' };

/**
 * The exam screen. Everything after the first paint is a browser call made with the student's own session,
 * so the nonce stays in this tab and answers can queue offline; the server renders only the shell.
 */
export default async function AttemptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const me = await requireArea('student');
  const { data } = await (
    await createClient()
  )
    .from('people')
    .select('preferred_language')
    .eq('id', me.personId)
    .maybeSingle();
  return <ExamScreen attemptId={id} defaultLang={data?.preferred_language === 'ta' ? 'ta' : 'en'} />;
}
