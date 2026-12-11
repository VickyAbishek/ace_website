import { describe, expect, it } from 'vitest';
import {
  type Answer,
  type PaperItem,
  EMPTY_ANSWER,
  blankCount,
  firstWhere,
  isAnswered,
  itemState,
  summarise,
  toSavePayload,
} from './answers';

const item = (id: string, type: PaperItem['type'] = 'single'): PaperItem => ({
  id,
  section_id: 's1',
  type,
  stem: id,
  stem_ta: null,
  options: [],
  media: [],
  marks: 1,
  negative_marks: 0,
});
const a = (p: Partial<Answer>): Answer => ({ ...EMPTY_ANSWER, ...p });

describe('answer states (palette, PLAN §8.8)', () => {
  it('"Answer not known" counts as answered; a mark alone does not', () => {
    expect(isAnswered(a({ notKnown: true }))).toBe(true);
    expect(isAnswered(a({ selected: ['x'] }))).toBe(true);
    expect(isAnswered(a({ numeric: '2' }))).toBe(true);
    expect(isAnswered(a({ numeric: '  ' }))).toBe(false);
    expect(isAnswered(a({ marked: true }))).toBe(false);
  });

  it('gives each item one of the five palette states', () => {
    expect(itemState(undefined, false)).toBe('not_visited');
    expect(itemState(undefined, true)).toBe('not_answered');
    expect(itemState(a({ selected: ['x'] }), true)).toBe('answered');
    expect(itemState(a({ marked: true }), true)).toBe('marked');
    expect(itemState(a({ selected: ['x'], marked: true }), true)).toBe('answered_marked');
  });

  it('summarises counts for the submit dialog and finds the first unanswered or marked', () => {
    const items = [item('1'), item('2'), item('3'), item('4')];
    const answers = {
      '1': a({ selected: ['x'] }),
      '2': a({ marked: true }),
      '3': a({ selected: ['y'], marked: true }),
    };
    const visited = new Set(['1', '2', '3']);
    expect(summarise(items, answers, visited)).toEqual({
      answered: 1,
      answered_marked: 1,
      marked: 1,
      not_answered: 0,
      not_visited: 1,
    });
    expect(firstWhere(items, answers, visited, 'unanswered')).toBe(1);
    expect(firstWhere(items, answers, visited, 'marked')).toBe(1);
    expect(firstWhere([item('1')], { '1': a({ selected: ['x'] }) }, visited, 'marked')).toBe(-1);
  });

  it('counts blanks for the TNPSC warning', () => {
    const items = [item('1'), item('2'), item('3')];
    expect(blankCount(items, { '1': a({ notKnown: true }), '2': a({ marked: true }) })).toBe(2);
  });

  it('builds the save payload the RPC expects', () => {
    expect(toSavePayload('i', a({ selected: ['b', 'a'], marked: true }), 1200)).toEqual({
      item_id: 'i',
      selected: ['b', 'a'],
      numeric: null,
      not_known: false,
      marked: true,
      time_ms: 1200,
    });
    expect(toSavePayload('i', a({ numeric: ' 2.5 ' }), 0)).toMatchObject({ selected: null, numeric: '2.5' });
    expect(toSavePayload('i', a({ numeric: '' }), 0)).toMatchObject({ numeric: null });
  });
});
