import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useBusyAction } from './use-busy-action';

describe('useBusyAction', () => {
  it('marks only the started action busy, and every action pending, until the work ends', async () => {
    const { result } = renderHook(() => useBusyAction<'save' | 'archive'>());
    let finish: () => void = () => {};
    const work = new Promise<void>((resolve) => {
      finish = resolve;
    });

    act(() => result.current.run('save', () => work));
    expect(result.current.pending).toBe(true);
    expect(result.current.isBusy('save')).toBe(true);
    expect(result.current.isBusy('archive')).toBe(false);

    await act(async () => {
      finish();
      await work;
    });
    expect(result.current.pending).toBe(false);
    expect(result.current.isBusy('save')).toBe(false);
  });
});
