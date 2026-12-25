import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ReviewItem } from '@/lib/attempt/queries';
import { ReviewList } from './review-list';

const item = {
  number: 1,
  item_id: 'i1',
  section_id: 's1',
  type: 'single',
  status: 'active',
  stem: 'Pick one',
  stem_ta: null,
  media: [],
  explanation: null,
  explanation_ta: null,
  options: [
    { id: 'a', text: 'Square of x', text_ta: 'x இன் வர்க்கம் $x^2$' },
    { id: 'b', text: 'Cube', text_ta: null },
  ],
  answer: { selected: ['a'], numeric: null, not_known: false },
  key: { correct_option_ids: ['a'] },
  is_correct: true,
  marks_awarded: 1,
  marks: 1,
  negative_marks: 0,
  time_ms: 4000,
} as unknown as ReviewItem;

describe('ReviewList (SECURITY-REVIEW A6)', () => {
  it('renders Tamil option text through RichText, so maths shows as maths', () => {
    const { container } = render(<ReviewList items={[item]} media={{}} />);
    const tamil = container.querySelector('[lang="ta"]');
    expect(tamil?.textContent).toContain('வர்க்கம்');
    expect(tamil?.querySelector('.katex')).not.toBeNull();
    expect(tamil?.textContent).not.toContain('$x^2$');
  });
});
