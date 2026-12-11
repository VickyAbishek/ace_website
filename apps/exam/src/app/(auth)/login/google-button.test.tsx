import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const signInWithOAuth = vi.fn();
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ auth: { signInWithOAuth } }) }));

import { GoogleButton, callbackUrl } from './google-button';

describe('GoogleButton (AUTH-12)', () => {
  beforeEach(() => {
    signInWithOAuth.mockReset();
  });

  it('starts Google sign-in with our callback and the page to return to', async () => {
    signInWithOAuth.mockResolvedValue({ error: null });
    render(<GoogleButton next="/a/people" />);
    fireEvent.click(screen.getByRole('button', { name: 'Continue with Google' }));
    await waitFor(() => expect(signInWithOAuth).toHaveBeenCalledTimes(1));
    expect(signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=%2Fa%2Fpeople`,
        queryParams: { prompt: 'select_account' },
      },
    });
  });

  it('shows a friendly error and re-enables the button when Google cannot start', async () => {
    signInWithOAuth.mockResolvedValue({ error: new Error('network') });
    render(<GoogleButton next={null} />);
    fireEvent.click(screen.getByRole('button', { name: 'Continue with Google' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong');
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeEnabled();
  });
});

describe('callbackUrl', () => {
  it('omits next when there is none', () => {
    expect(callbackUrl('https://exam.acegroupofinstitute.in', null)).toBe(
      'https://exam.acegroupofinstitute.in/auth/callback',
    );
  });
});
