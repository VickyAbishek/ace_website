import { NextResponse, type NextRequest } from 'next/server';
import { actorFor } from '@/lib/auth/session';
import { csvFilename } from '@/lib/reports/csv';
import { loadTestReport } from '@/lib/reports/queries';
import { studentsCsv } from '@/lib/reports/students-csv';

/**
 * The test report's student table as a CSV download (PLAN §8.7). report_test checks access again and returns no
 * scores before evaluation, so there is nothing to export until then.
 */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new NextResponse('Not found', { status: 404 });
  if (!(await actorFor('staff'))) return new NextResponse('Forbidden', { status: 403 });

  const { data, error } = await loadTestReport(id);
  if (error === 'NOT_FOUND') return new NextResponse('Not found', { status: 404 });
  if (error === 'FORBIDDEN' || error === 'NOT_ACTIVE') return new NextResponse('Forbidden', { status: 403 });
  if (!data) return new NextResponse('Could not load the report', { status: 500 });
  if (!data.ready) return new NextResponse('This test has not been evaluated yet', { status: 409 });

  return new NextResponse(studentsCsv(data.students), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${csvFilename(data.test.title, 'students')}"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
