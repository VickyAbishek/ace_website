import { describe, expect, it } from 'vitest';
import { isProtectedPath, loginRedirectPath } from './routes';

describe('isProtectedPath', () => {
  it.each(['/s', '/s/attempt/123', '/t', '/t/tests/9/evaluate', '/a', '/a/people'])(
    '%s needs a session',
    (p) => {
      expect(isProtectedPath(p)).toBe(true);
    },
  );

  it.each(['/', '/login', '/pending', '/disabled', '/auth/callback', '/sx', '/teacher', '/about'])(
    '%s is reachable without a session',
    (p) => {
      expect(isProtectedPath(p)).toBe(false);
    },
  );
});

describe('loginRedirectPath', () => {
  it('sends people back to where they were going after sign-in', () => {
    expect(loginRedirectPath('/s/attempt/1', '')).toBe('/login?next=%2Fs%2Fattempt%2F1');
  });

  it('keeps the query string', () => {
    expect(loginRedirectPath('/t/tests', '?page=2')).toBe('/login?next=%2Ft%2Ftests%3Fpage%3D2');
  });
});
