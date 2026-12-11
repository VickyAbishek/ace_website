import { MEDIA_NAME } from './payload';

/** Pure helpers for question markdown (no React, no CSS): safe to import from Server Actions. */

export const MEDIA_PREFIX = 'media:';

export function mediaNameOf(src: string | undefined): string | null {
  if (!src?.startsWith(MEDIA_PREFIX)) return null;
  const name = src.slice(MEDIA_PREFIX.length);
  return MEDIA_NAME.test(name) ? name : null;
}

/** The media names a markdown text refers to, in order (to sign their URLs and to store with the version). */
export function mediaNamesIn(...texts: (string | null | undefined)[]): string[] {
  const names = new Set<string>();
  for (const t of texts) {
    for (const m of (t ?? '').matchAll(/!\[[^\]]*\]\(media:([^)\s]+)\)/g)) {
      if (MEDIA_NAME.test(m[1]!)) names.add(m[1]!);
    }
  }
  return [...names];
}

/**
 * remark-math reads `$$…$$` on one line as inline maths; display maths needs the fences on their own lines.
 * Teachers (and Excel cells) write it on one line, so a line holding only `$$…$$` becomes a display block.
 */
export function promoteDisplayMath(md: string): string {
  return md.replace(/^[ \t]*\$\$([^$\n]+?)\$\$[ \t]*$/gm, (_m, tex: string) => `$$\n${tex.trim()}\n$$`);
}
