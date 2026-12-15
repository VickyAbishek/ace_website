import { describe, expect, it } from 'vitest';
import { heatStep } from './heat-cell';

describe('heatStep', () => {
  it('maps accuracy to five 20-point steps, clamping the ends', () => {
    expect([0, 19.9, 20, 59, 80, 100, 120, -5].map(heatStep)).toEqual([0, 0, 1, 2, 4, 4, 4, 0]);
  });
});
