import { describe, expect, it } from 'vitest';
import { canEnter, homePathFor, isProtectedPath, loginRedirectPath, safeNextPath } from './routes';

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

describe('homePathFor', () => {
  it.each([
    [{ status: 'active', role: 'student' }, '/s'],
    [{ status: 'active', role: 'teacher' }, '/t'],
    [{ status: 'active', role: 'admin' }, '/a'],
    [{ status: 'pending', role: 'student' }, '/pending'],
    [{ status: 'unknown', role: null }, '/pending'],
    [{ status: 'disabled', role: 'admin' }, '/disabled'],
  ] as const)('%o → %s', (who, path) => {
    expect(homePathFor(who)).toBe(path);
  });
});

describe('canEnter', () => {
  it('lets each role into its own area, and admins into the staff area', () => {
    expect(canEnter('student', 'student')).toBe(true);
    expect(canEnter('teacher', 'staff')).toBe(true);
    expect(canEnter('admin', 'staff')).toBe(true);
    expect(canEnter('admin', 'admin')).toBe(true);
  });

  it('keeps everyone else out', () => {
    expect(canEnter('student', 'staff')).toBe(false);
    expect(canEnter('student', 'admin')).toBe(false);
    expect(canEnter('teacher', 'admin')).toBe(false);
    expect(canEnter('teacher', 'student')).toBe(false);
    expect(canEnter('admin', 'student')).toBe(false);
  });
});

describe('safeNextPath', () => {
  it.each(['/s', '/a/people?tab=staff', '/t/tests/1'])('keeps an in-app path: %s', (p) => {
    expect(safeNextPath(p)).toBe(p);
  });

  it.each([
    null,
    '',
    'https://evil.example',
    '//evil.example',
    '/\\evil.example',
    '/\t/evil.example', // browsers strip the tab: //evil.example
    '/\n/evil.example',
    '/ok\u0000',
    'javascript:alert(1)',
    '/login',
    '/auth/callback',
    '/a/../auth/callback', // normalised before the check
    '/.//evil.example', // normalises to //evil.example
    '/a/..//evil.example',
    '/./\\evil.example',
  ])('drops an unsafe or pointless target: %s', (p) => {
    expect(safeNextPath(p)).toBeNull();
  });

  it('returns the normalised path', () => {
    expect(safeNextPath('/a/./people/../people?tab=staff#top')).toBe('/a/people?tab=staff#top');
  });
});
