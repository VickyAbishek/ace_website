import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Question images, browser side (PLAN §6.10, QB-11). Images are re-encoded to fit the bucket's 1 MB limit
 * (which also drops EXIF, such as where a phone photo was taken) and named with a random UUID, so a file
 * name never hints at an answer. The bucket and its RLS policy enforce type, size and name again.
 */

export const MEDIA_BUCKET = 'question-media';
export const MAX_UPLOAD_BYTES = 1024 * 1024;
const MAX_SIDE = 1600;
const ACCEPTED = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

export type UploadResult = { ok: true; name: string; url: string } | { ok: false; message: string };

export function scaledSize(
  width: number,
  height: number,
  maxSide = MAX_SIDE,
): { width: number; height: number } {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

async function reencode(file: File): Promise<Blob | null> {
  const bitmap = await createImageBitmap(file);
  const { width, height } = scaledSize(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  for (const quality of [0.9, 0.8, 0.65, 0.5]) {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', quality));
    if (blob && blob.size <= MAX_UPLOAD_BYTES) return blob;
  }
  return null;
}

export async function uploadQuestionImage(supabase: SupabaseClient, file: File): Promise<UploadResult> {
  if (!ACCEPTED.includes(file.type)) return { ok: false, message: 'Choose a PNG, JPG, WebP or GIF image.' };
  let blob: Blob = file;
  let ext = file.type === 'image/jpeg' ? 'jpg' : file.type.split('/')[1]!;
  // GIFs keep their animation, so they are never re-encoded; others are when large.
  if (file.type !== 'image/gif' && file.size > MAX_UPLOAD_BYTES / 2) {
    const smaller = await reencode(file).catch(() => null);
    if (smaller) {
      blob = smaller;
      ext = 'webp';
    }
  }
  if (blob.size > MAX_UPLOAD_BYTES)
    return { ok: false, message: 'That image is over 1 MB even after shrinking. Crop it and try again.' };

  const name = `${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage
    .from(MEDIA_BUCKET)
    .upload(name, blob, { contentType: ext === 'webp' ? 'image/webp' : file.type, upsert: false });
  if (error)
    return { ok: false, message: 'The image could not be uploaded. Check your connection and try again.' };
  const { data } = await supabase.storage.from(MEDIA_BUCKET).createSignedUrl(name, 60 * 60);
  return data?.signedUrl
    ? { ok: true, name, url: data.signedUrl }
    : { ok: false, message: 'The image uploaded but cannot be shown. Save and reopen the question.' };
}
