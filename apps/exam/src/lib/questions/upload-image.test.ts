import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import { MEDIA_NAME } from './payload';
import { scaledSize, uploadQuestionImage } from './upload-image';

function fakeSupabase({
  uploadError = null as null | { message: string },
  signed = 'https://signed.example/x',
} = {}) {
  const upload = vi.fn().mockResolvedValue({ error: uploadError });
  const createSignedUrl = vi.fn().mockResolvedValue({ data: signed ? { signedUrl: signed } : null });
  const client = { storage: { from: vi.fn(() => ({ upload, createSignedUrl })) } };
  return { client: client as unknown as SupabaseClient, upload, from: client.storage.from };
}

const png = (bytes = 2000) => new File([new Uint8Array(bytes)], 'answer-B.png', { type: 'image/png' });

describe('uploadQuestionImage (QB-11)', () => {
  it('refuses anything that is not an image', async () => {
    const { client, upload } = fakeSupabase();
    const r = await uploadQuestionImage(client, new File(['x'], 'notes.pdf', { type: 'application/pdf' }));
    expect(r).toEqual({ ok: false, message: expect.stringContaining('PNG') });
    expect(upload).not.toHaveBeenCalled();
  });

  it('uploads a small image under a random name, never its file name', async () => {
    const { client, upload, from } = fakeSupabase();
    const r = await uploadQuestionImage(client, png());
    expect(from).toHaveBeenCalledWith('question-media');
    const [name, , options] = upload.mock.calls[0]!;
    expect(name).toMatch(MEDIA_NAME);
    expect(name).not.toContain('answer');
    expect(options).toMatchObject({ contentType: 'image/png', upsert: false });
    expect(r).toEqual({ ok: true, name, url: 'https://signed.example/x' });
  });

  it('refuses a GIF over 1 MB (GIFs are never re-encoded)', async () => {
    const { client, upload } = fakeSupabase();
    const r = await uploadQuestionImage(
      client,
      new File([new Uint8Array(1024 * 1024 + 1)], 'a.gif', { type: 'image/gif' }),
    );
    expect(r.ok).toBe(false);
    expect(upload).not.toHaveBeenCalled();
  });

  it('says so when the upload fails', async () => {
    const { client } = fakeSupabase({
      uploadError: { message: 'new row violates row-level security policy' },
    });
    const r = await uploadQuestionImage(client, png());
    expect(r).toEqual({ ok: false, message: expect.stringContaining('could not be uploaded') });
  });
});

describe('scaledSize', () => {
  it('keeps small images and shrinks the long side to 1600 px', () => {
    expect(scaledSize(800, 600)).toEqual({ width: 800, height: 600 });
    expect(scaledSize(4000, 3000)).toEqual({ width: 1600, height: 1200 });
    expect(scaledSize(1000, 5000)).toEqual({ width: 320, height: 1600 });
  });
});
