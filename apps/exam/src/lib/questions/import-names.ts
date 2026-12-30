import type { ImportRow } from './import-file';

/**
 * Unrecognised names in an import file (categories, subjects, topics), grouped so a typo repeated on 100 rows
 * is fixed once. Matching is done here, in the browser, by rewriting the rows before they are checked:
 * the import RPC still validates every name itself, so nothing here can let a bad name through.
 */

export type NameKind = 'category' | 'subject' | 'topic';

export interface KnownNames {
  categories: { name: string }[];
  subjects: { id: string; name: string }[];
  topics: { subject_id: string; name: string }[];
}

export interface UnknownName {
  kind: NameKind;
  /** The name as the file spells it (first spelling seen). */
  name: string;
  /** For a topic: the subject it sits under, as the database spells it. */
  subject?: string;
  rows: number;
  /** The existing name that looks closest, if any is close enough to be a likely typo. */
  suggestion: string | null;
  /** Existing names it can be matched to (a topic: only the topics of its subject). */
  choices: string[];
}

/**
 * What each unrecognised name should become: an existing name, keyed by `nameKey`. For an exam category,
 * an empty string means "leave it out" (a question may have no category).
 */
export type NameMatches = Readonly<Record<string, string>>;

const norm = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();

/** The key a match is stored under. A topic belongs to a subject, so its key includes the subject. */
export function nameKey(kind: NameKind, name: string, subject?: string): string {
  return kind === 'topic' ? `topic\u0000${norm(subject ?? '')}\u0000${norm(name)}` : `${kind}\u0000${norm(name)}`;
}

function distance(a: string, b: string): number {
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0]!;
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const up = prev[j]!;
      prev[j] = Math.min(up + 1, prev[j - 1]! + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = up;
    }
  }
  return prev[b.length]!;
}

/** The candidate a typo most likely meant: within a few edits, or one name containing the other. */
export function closestName(name: string, candidates: readonly string[]): string | null {
  const n = norm(name);
  if (!n) return null;
  let best: { name: string; score: number } | null = null;
  for (const c of candidates) {
    const m = norm(c);
    const d = distance(n, m);
    const limit = Math.max(2, Math.floor(Math.max(n.length, m.length) * 0.3));
    const contains = n.length >= 3 && m.length >= 3 && (m.includes(n) || n.includes(m));
    if (d > limit && !contains) continue;
    const score = contains ? Math.min(d, 1) : d;
    if (!best || score < best.score) best = { name: c, score };
  }
  return best?.name ?? null;
}

/** The rows with every matched name replaced by the existing name it was matched to. */
export function applyMatches(rows: readonly ImportRow[], matches: NameMatches): ImportRow[] {
  if (Object.keys(matches).length === 0) return [...rows];
  return rows.map((row) => {
    const subject = matches[nameKey('subject', row.subject)] ?? row.subject;
    const topic = row.topic ? (matches[nameKey('topic', row.topic, subject)] ?? row.topic) : row.topic;
    const categories = row.categories
      .map((c) => matches[nameKey('category', c)] ?? c)
      .filter((c, i, all) => c !== '' && all.indexOf(c) === i);
    return { ...row, subject, topic, categories };
  });
}

/**
 * Every name in the rows that the database does not know, with how many rows use it. Topics are listed only
 * under subjects that exist, because a topic can only be judged once its subject is known.
 */
export function findUnknownNames(rows: readonly ImportRow[], known: KnownNames): UnknownName[] {
  const categories = new Map(known.categories.map((c) => [norm(c.name), c.name]));
  const subjects = new Map(known.subjects.map((s) => [norm(s.name), s]));
  const topicsOf = new Map<string, string[]>();
  for (const t of known.topics) topicsOf.set(t.subject_id, [...(topicsOf.get(t.subject_id) ?? []), t.name]);

  const found = new Map<string, UnknownName>();
  const add = (kind: NameKind, name: string, choices: string[], subject?: string) => {
    const key = nameKey(kind, name, subject);
    const seen = found.get(key);
    if (seen) found.set(key, { ...seen, rows: seen.rows + 1 });
    else found.set(key, { kind, name: name.trim(), subject, rows: 1, suggestion: closestName(name, choices), choices });
  };

  for (const row of rows) {
    for (const c of row.categories) {
      if (c.trim() && !categories.has(norm(c))) add('category', c, [...categories.values()]);
    }
    if (!row.subject.trim()) continue;
    const subject = subjects.get(norm(row.subject));
    if (!subject) {
      add('subject', row.subject, known.subjects.map((s) => s.name));
      continue;
    }
    const topics = topicsOf.get(subject.id) ?? [];
    if (row.topic?.trim() && !topics.some((t) => norm(t) === norm(row.topic!))) {
      add('topic', row.topic, topics, subject.name);
    }
  }
  const order: Record<NameKind, number> = { subject: 0, topic: 1, category: 2 };
  return [...found.values()].sort((a, b) => order[a.kind] - order[b.kind] || b.rows - a.rows);
}
