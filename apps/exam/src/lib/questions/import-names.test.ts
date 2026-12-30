import { describe, expect, it } from 'vitest';
import type { ImportRow } from './import-file';
import { applyMatches, closestName, findUnknownNames, nameKey, type KnownNames } from './import-names';

const KNOWN: KnownNames = {
  categories: [{ name: 'TNPSC Group 4' }, { name: 'TNPSC Group 2' }],
  subjects: [
    { id: 's-pol', name: 'Polity' },
    { id: 's-his', name: 'History' },
  ],
  topics: [
    { subject_id: 's-pol', name: 'Fundamental Rights' },
    { subject_id: 's-his', name: 'Modern India' },
  ],
};

function row(patch: Partial<ImportRow>): ImportRow {
  return {
    type: 'single',
    categories: [],
    subject: 'Polity',
    topic: null,
    difficulty: null,
    tags: [],
    source: null,
    stem: 'Q',
    stem_ta: null,
    options: [],
    correct: 'A',
    numeric_min: null,
    numeric_max: null,
    explanation: null,
    explanation_ta: null,
    fixed_order: false,
    ...patch,
  };
}

describe('closestName', () => {
  it('finds the name a typo meant', () => {
    expect(closestName('Polty', ['Polity', 'History'])).toBe('Polity');
    expect(closestName('TNPSC Grp 4', ['TNPSC Group 4', 'TNPSC Group 2'])).toBe('TNPSC Group 4');
    expect(closestName('fundamental rights ', ['Fundamental Rights'])).toBe('Fundamental Rights');
  });

  it('suggests nothing for a genuinely new name', () => {
    expect(closestName('Geography', ['Polity', 'History'])).toBeNull();
    expect(closestName('', ['Polity'])).toBeNull();
  });
});

describe('findUnknownNames', () => {
  it('groups a repeated typo into one entry with its row count', () => {
    const rows = [row({ subject: 'Polty' }), row({ subject: 'polty ' }), row({ subject: 'Polity' })];
    const unknown = findUnknownNames(rows, KNOWN);
    expect(unknown).toHaveLength(1);
    expect(unknown[0]).toMatchObject({ kind: 'subject', name: 'Polty', rows: 2, suggestion: 'Polity' });
  });

  it('judges topics within their own subject only', () => {
    const rows = [
      row({ subject: 'Polity', topic: 'Fundmental Rights' }),
      // Exists, but under Polity, not History.
      row({ subject: 'History', topic: 'Fundamental Rights' }),
      row({ subject: 'Polity', topic: 'fundamental rights' }),
    ];
    const unknown = findUnknownNames(rows, KNOWN);
    expect(unknown.map((u) => [u.kind, u.name, u.subject, u.suggestion])).toEqual([
      ['topic', 'Fundmental Rights', 'Polity', 'Fundamental Rights'],
      ['topic', 'Fundamental Rights', 'History', null],
    ]);
    expect(unknown[1]!.choices).toEqual(['Modern India']);
  });

  it('waits for an unknown subject before judging its topics, and lists categories', () => {
    const rows = [row({ subject: 'Geography', topic: 'Rivers', categories: ['TNPSC Grp 4', 'TNPSC Group 2'] })];
    const unknown = findUnknownNames(rows, KNOWN);
    expect(unknown.map((u) => [u.kind, u.name])).toEqual([
      ['subject', 'Geography'],
      ['category', 'TNPSC Grp 4'],
    ]);
  });

  it('ignores blank names: the import check reports a missing subject itself', () => {
    expect(findUnknownNames([row({ subject: '', topic: ' ', categories: [] })], KNOWN)).toEqual([]);
  });
});

describe('applyMatches', () => {
  it('rewrites every matching row and leaves the input untouched', () => {
    const rows = [
      row({ subject: 'Polty', topic: 'Fundmental Rights', categories: ['TNPSC Grp 4'] }),
      row({ subject: 'History', topic: 'Modern India' }),
    ];
    const matches = {
      [nameKey('subject', 'polty')]: 'Polity',
      // The topic key uses the subject after its own match.
      [nameKey('topic', 'Fundmental Rights', 'Polity')]: 'Fundamental Rights',
      [nameKey('category', 'TNPSC Grp 4')]: 'TNPSC Group 4',
    };
    const out = applyMatches(rows, matches);
    expect(out[0]).toMatchObject({
      subject: 'Polity',
      topic: 'Fundamental Rights',
      categories: ['TNPSC Group 4'],
    });
    expect(out[1]).toEqual(rows[1]);
    expect(rows[0]!.subject).toBe('Polty');
    expect(findUnknownNames(out, KNOWN)).toEqual([]);
  });

  it('drops a category matched to nothing, and does not repeat one matched to a name already there', () => {
    const rows = [row({ categories: ['TNPSC Grp 4', 'TNPSC Group 4', 'Old Exam'] })];
    const out = applyMatches(rows, {
      [nameKey('category', 'TNPSC Grp 4')]: 'TNPSC Group 4',
      [nameKey('category', 'Old Exam')]: '',
    });
    expect(out[0]!.categories).toEqual(['TNPSC Group 4']);
  });
});
