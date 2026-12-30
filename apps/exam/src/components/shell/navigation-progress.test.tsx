import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const nav = vi.hoisted(() => ({ pathname: '/t/questions', search: '' }));
vi.mock('next/navigation', () => ({
  usePathname: () => nav.pathname,
  useSearchParams: () => new URLSearchParams(nav.search),
}));

import { isInAppNavigation, NavigationProgress } from './navigation-progress';

const ORIGIN = window.location.origin;

function clickOn(html: string, init: MouseEventInit = {}): MouseEvent {
  document.body.innerHTML = html;
  const target = document.body.querySelector('[data-t]') ?? document.body.firstElementChild!;
  const event = new MouseEvent('click', { bubbles: true, button: 0, ...init });
  Object.defineProperty(event, 'target', { value: target });
  return event;
}

describe('isInAppNavigation', () => {
  it('counts a plain click on a link to another page of the app', () => {
    expect(isInAppNavigation(clickOn('<a href="/t/tests">Tests</a>'), ORIGIN, '/t/questions')).toBe(true);
  });

  it('counts a click on an element inside the link', () => {
    const e = clickOn('<a href="/t/tests"><span data-t>Tests</span></a>');
    expect(isInAppNavigation(e, ORIGIN, '/t/questions')).toBe(true);
  });

  it('ignores the current address, other sites, new tabs, downloads and modified clicks', () => {
    const here = '/t/questions';
    expect(isInAppNavigation(clickOn('<a href="/t/questions">Same</a>'), ORIGIN, here)).toBe(false);
    expect(isInAppNavigation(clickOn('<a href="https://example.com/">Out</a>'), ORIGIN, here)).toBe(false);
    expect(isInAppNavigation(clickOn('<a href="/t/tests" target="_blank">Tab</a>'), ORIGIN, here)).toBe(false);
    expect(isInAppNavigation(clickOn('<a href="/t/x.csv" download>CSV</a>'), ORIGIN, here)).toBe(false);
    expect(isInAppNavigation(clickOn('<a href="/t/tests">T</a>', { metaKey: true }), ORIGIN, here)).toBe(false);
    expect(isInAppNavigation(clickOn('<a href="/t/tests">T</a>', { button: 1 }), ORIGIN, here)).toBe(false);
    expect(isInAppNavigation(clickOn('<button>Save</button>'), ORIGIN, here)).toBe(false);
  });

  it('counts a change of search params on the same page', () => {
    const e = clickOn('<a href="/t/questions?view=archived">Archived</a>');
    expect(isInAppNavigation(e, ORIGIN, '/t/questions')).toBe(true);
  });
});

describe('NavigationProgress', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    nav.pathname = '/t/questions';
    nav.search = '';
  });
  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  function setup() {
    const view = render(
      <>
        <NavigationProgress />
        {/* A plain anchor on purpose: the bar must react to any link, not only <Link>. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/t/tests">Tests</a>
        <form action="/t/questions" data-navigates onSubmit={(e) => e.preventDefault()}>
          <button>Search</button>
        </form>
        <form onSubmit={(e) => e.preventDefault()}>
          <button>Save</button>
        </form>
      </>,
    );
    return view;
  }

  it('shows on a link click and hides when the address changes', () => {
    const view = setup();
    expect(screen.queryByRole('progressbar')).toBeNull();
    // Stop jsdom from trying to navigate; the bar listens in the capture phase, before this.
    screen.getByText('Tests').addEventListener('click', (e) => e.preventDefault());
    fireEvent.click(screen.getByText('Tests'));
    expect(screen.getByRole('progressbar', { name: 'Loading page' })).toBeTruthy();

    nav.pathname = '/t/tests';
    view.rerender(
      <>
        <NavigationProgress />
      </>,
    );
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('shows for search forms but not for action forms', () => {
    setup();
    fireEvent.click(screen.getByText('Save'));
    expect(screen.queryByRole('progressbar')).toBeNull();
    fireEvent.click(screen.getByText('Search'));
    expect(screen.getByRole('progressbar')).toBeTruthy();
  });

  it('stays off when a search form would load the page it is already on', () => {
    window.history.replaceState(null, '', '/t/questions?q=gst');
    render(
      <>
        <NavigationProgress />
        <form action="/t/questions" data-navigates onSubmit={(e) => e.preventDefault()}>
          <input name="q" defaultValue="gst" />
          <button>Search</button>
        </form>
      </>,
    );
    fireEvent.click(screen.getByText('Search'));
    expect(screen.queryByRole('progressbar')).toBeNull();
    window.history.replaceState(null, '', '/');
  });

  it('gives up after 20 seconds so it never sticks', () => {
    setup();
    fireEvent.click(screen.getByText('Search'));
    expect(screen.getByRole('progressbar')).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(20_000);
    });
    expect(screen.queryByRole('progressbar')).toBeNull();
  });
});
