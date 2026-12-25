import { describe, expect, it } from 'vitest';
import {
  addQuestions,
  applyPreset,
  effectiveMarks,
  formatMarks,
  moveItem,
  parseMarksInput,
  removeItem,
  removeSection,
  rulesSchema,
  sectionsPayload,
  sectionsSchema,
  totals,
  updateItem,
  updateSection,
  type Marking,
  type Preset,
  type QuestionBrief,
  type SectionDraft,
} from './draft';

const brief = (n: number): QuestionBrief => ({
  question_id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
  number: n,
  type: 'single',
  difficulty: 2,
  stem: `Question ${n}`,
  has_tamil: false,
  subject: 'Maths',
  topic: null,
  archived: false,
  version_no: 1,
  current_version_no: 1,
  times_used: 0,
  last_used_at: null,
});
const section = (key: string, ns: number[]): SectionDraft => ({
  key,
  title: key,
  instructions: '',
  items: ns.map((n) => ({ question: brief(n), marks: null, negative_marks: null })),
});
const ids = (s: SectionDraft) => s.items.map((i) => i.question.number);

const PRESETS: Preset[] = [
  { id: 'ssc', label: 'SSC', marks: 2, negative: 0.5, answer_not_known_option: false, blank_penalty: 0 },
  { id: 'tnpsc', label: 'TNPSC', marks: 1.5, negative: 0, answer_not_known_option: true, blank_penalty: 0.5 },
];
const marking: Marking = {
  marking_preset: 'none',
  default_marks: 1,
  default_negative: 0,
  answer_not_known_option: false,
  blank_penalty: 0,
};

describe('paper editing', () => {
  it('adds questions to one section and skips any already in the test', () => {
    const before = [section('A', [1]), section('B', [2])];
    const { sections, added } = addQuestions(before, 'B', [brief(1), brief(3), brief(3), brief(4)]);
    expect(added).toBe(2);
    expect(sections.map(ids)).toEqual([[1], [2, 3, 4]]);
    expect(before.map(ids)).toEqual([[1], [2]]); // not mutated
  });

  it('moves an item within its section and ignores moves out of range', () => {
    const s = [section('A', [1, 2, 3])];
    expect(ids(moveItem(s, 'A', 0, 2)[0]!)).toEqual([2, 3, 1]);
    expect(ids(moveItem(s, 'A', 2, 0)[0]!)).toEqual([3, 1, 2]);
    expect(moveItem(s, 'A', 0, 5)).toEqual(s);
    expect(ids(s[0]!)).toEqual([1, 2, 3]);
  });

  it('removes, updates and renames immutably', () => {
    const s = [section('A', [1, 2]), section('B', [])];
    expect(ids(removeItem(s, 'A', 0)[0]!)).toEqual([2]);
    expect(updateItem(s, 'A', 1, { marks: 4 })[0]!.items[1]!.marks).toBe(4);
    expect(updateSection(s, 'B', { title: 'GK' })[1]!.title).toBe('GK');
    expect(s[0]!.items[1]!.marks).toBeNull();
  });

  it('keeps the last section', () => {
    const one = [section('A', [1])];
    expect(removeSection(one, 'A')).toBe(one);
    expect(removeSection([...one, section('B', [])], 'B')).toHaveLength(1);
  });

  it('sends only ids and overrides to the server', () => {
    const s = updateItem([section('A', [7])], 'A', 0, { marks: 2 });
    expect(sectionsPayload(s)).toEqual([
      {
        title: 'A',
        instructions: '',
        items: [{ question_id: brief(7).question_id, marks: 2, negative_marks: null }],
      },
    ]);
  });
});

describe('marks', () => {
  it('uses the default unless the item overrides it (TST-05)', () => {
    const s = updateItem([section('A', [1, 2])], 'A', 0, { marks: 4, negative_marks: 1 });
    expect(effectiveMarks(s[0]!.items[0]!, { default_marks: 2, default_negative: 0.5 })).toEqual({
      marks: 4,
      negative: 1,
      overridden: true,
    });
    expect(totals(s, { default_marks: 2, default_negative: 0.5 })).toEqual({
      questions: 2,
      marks: 6,
      overrides: 1,
    });
  });

  it('applies presets and keeps numbers for custom', () => {
    expect(applyPreset(marking, 'tnpsc', PRESETS)).toEqual({
      marking_preset: 'tnpsc',
      default_marks: 1.5,
      default_negative: 0,
      answer_not_known_option: true,
      blank_penalty: 0.5,
    });
    expect(applyPreset({ ...marking, default_marks: 3 }, 'custom', PRESETS)).toMatchObject({
      marking_preset: 'custom',
      default_marks: 3,
    });
  });

  it('formats marks the way the mockup reads', () => {
    expect(formatMarks(2, 0.5)).toBe('+2 / −0.5');
    expect(formatMarks(1.5, 0)).toBe('+1.5');
    expect(formatMarks(1, 1 / 3)).toBe('+1 / −0.333');
  });

  it('parses marks inputs: blank is the default, junk is NaN', () => {
    expect(parseMarksInput(' ')).toBeNull();
    expect(parseMarksInput('2.5')).toBe(2.5);
    expect(parseMarksInput('1,5')).toBeNaN();
    expect(parseMarksInput('0.3333')).toBeNaN();
  });
});

describe('validation', () => {
  const rules = {
    mode: 'exam',
    duration_minutes: 60,
    opens_at: '2026-12-20T04:00:00.000Z',
    closes_at: '2026-12-20T05:30:00.000Z',
    results_release_at: null,
    late_entry_minutes: 15,
    max_attempts: 1,
    shuffle_questions: true,
    shuffle_options: true,
    solutions_visible: true,
    evaluation_mode: 'teacher',
    marking_preset: 'gate',
    default_marks: 1,
    default_negative: 0.333,
    answer_not_known_option: false,
    blank_penalty: 0,
  };

  it('accepts valid rules and refuses bad numbers', () => {
    expect(rulesSchema.safeParse(rules).success).toBe(true);
    expect(rulesSchema.safeParse({ ...rules, duration_minutes: 0 }).success).toBe(false);
    expect(rulesSchema.safeParse({ ...rules, default_marks: 0 }).success).toBe(false);
    expect(rulesSchema.safeParse({ ...rules, default_negative: 0.3333 }).success).toBe(false);
    expect(rulesSchema.safeParse({ ...rules, opens_at: 'tomorrow' }).success).toBe(false);
  });

  it('caps sections and items', () => {
    const many = Array.from({ length: 21 }, () => ({ title: 'x', instructions: '', items: [] }));
    expect(sectionsSchema.safeParse(many).success).toBe(false);
    const item = { question_id: brief(1).question_id, marks: null, negative_marks: null };
    const big = [{ title: 'x', instructions: '', items: Array.from({ length: 501 }, () => item) }];
    expect(sectionsSchema.safeParse(big).success).toBe(false);
  });
});
