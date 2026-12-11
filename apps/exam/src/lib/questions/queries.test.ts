import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
const rpc = vi.fn();
const createSignedUrls = vi.fn();
const table = (rows: unknown[]) => {
  const q = { select: () => q, is: () => q, order: () => Promise.resolve({ data: rows }) };
  return q;
};
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    rpc,
    from: (name: string) => table(name === 'subjects' ? [{ id: 's', name: 'Maths' }] : []),
    storage: { from: () => ({ createSignedUrls }) },
  }),
}));

const { loadQuestionForEdit, loadTaxonomy, searchBank, signMedia } = await import('./queries');

beforeEach(() => {
  rpc.mockReset();
  createSignedUrls.mockReset();
});

describe('question queries', () => {
  it('loads the syllabus', async () => {
    expect(await loadTaxonomy()).toEqual({
      subjects: [{ id: 's', name: 'Maths' }],
      topics: [],
      categories: [],
    });
  });

  it('sends only the filters that are set', async () => {
    rpc.mockResolvedValue({ data: { total: 0, page: 2, page_size: 50, rows: [] }, error: null });
    await searchBank({ q: 'x', subject_id: '', archived: false, owner: 'me' }, 2);
    expect(rpc).toHaveBeenCalledWith('search_questions', { p_filters: { q: 'x', owner: 'me' }, p_page: 2 });
  });

  it('passes the RPC error code through', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'FORBIDDEN' } });
    expect(await searchBank({}, 1)).toEqual({ error: 'FORBIDDEN' });
    expect(await loadQuestionForEdit('id')).toEqual({ error: 'FORBIDDEN' });
  });

  it('signs media and leaves out objects that are missing', async () => {
    expect(await signMedia([])).toEqual({});
    createSignedUrls.mockResolvedValue({
      data: [
        { path: 'a.png', signedUrl: 'https://s/a' },
        { path: 'b.png', signedUrl: '' },
      ],
    });
    expect(await signMedia(['a.png', 'b.png'])).toEqual({ 'a.png': 'https://s/a' });
  });
});
