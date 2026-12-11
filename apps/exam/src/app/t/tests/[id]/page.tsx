import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Alert } from '@/components/ui/alert';
import { requireArea } from '@/lib/auth/session';
import { loadTaxonomy } from '@/lib/questions/queries';
import { describeTestError } from '@/lib/tests/errors';
import { getTest, loadBatches, loadPresets } from '@/lib/tests/queries';
import { PublishedTest } from './published-test';
import { stepFrom } from '@/lib/tests/steps';
import { TestBuilder } from './test-builder';

export const metadata: Metadata = { title: 'Test' };

type Search = Record<string, string | string[] | undefined>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function TestPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Search>;
}) {
  await requireArea('staff');
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const sp = await searchParams;
  const rawStep = Array.isArray(sp.step) ? sp.step[0] : sp.step;
  const step = stepFrom(rawStep);

  const [detail, presets, taxonomy, batches] = await Promise.all([
    getTest(id),
    loadPresets(),
    loadTaxonomy(),
    loadBatches(),
  ]);
  if ('error' in detail) {
    if (detail.error === 'NOT_FOUND') notFound();
    return <Alert tone="err">{describeTestError(detail.error)}</Alert>;
  }

  if (detail.test.status === 'draft' && detail.test.can_edit) {
    // Remount after each save so the local copy starts from what the database now holds.
    return (
      <TestBuilder
        key={`${detail.test.id}:${detail.test.updated_at}`}
        detail={detail}
        step={step}
        presets={presets}
        taxonomy={taxonomy}
        batches={batches}
      />
    );
  }
  return <PublishedTest detail={detail} batches={batches} />;
}
