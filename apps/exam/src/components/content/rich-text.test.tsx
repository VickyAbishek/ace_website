import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { mediaNamesIn, promoteDisplayMath, RichText } from './rich-text';

const IMG = '0b6e9c1e-1d2f-4a3b-9c4d-5e6f7a8b9c0d.png';

function html(md: string, mediaUrls?: Record<string, string>) {
  return render(<RichText mediaUrls={mediaUrls}>{md}</RichText>).container;
}

describe('RichText (QB-09)', () => {
  it('renders no raw HTML: <script> and <img onerror> stay inert', () => {
    const c = html('Hi <script>alert(1)</script> <img src=x onerror="alert(1)"> <b>bold</b>');
    expect(c.querySelector('script')).toBeNull();
    expect(c.querySelector('img')).toBeNull();
    expect(c.querySelector('b')).toBeNull();
    expect(c.innerHTML).not.toContain('onerror');
  });

  it('drops javascript: links', () => {
    const c = html('[click](javascript:alert(1)) and [ok](https://example.org)');
    const links = [...c.querySelectorAll('a')];
    expect(links.map((a) => a.getAttribute('href') ?? '')).not.toContain('javascript:alert(1)');
    expect(links.some((a) => a.getAttribute('href') === 'https://example.org')).toBe(true);
    expect(links.every((a) => a.rel.includes('noopener'))).toBe(true);
  });

  it('renders inline and display maths with KaTeX', () => {
    const c = html('Inline $x^2$ and\n\n$$\\frac{a}{b}$$');
    expect(c.querySelectorAll('.katex').length).toBeGreaterThanOrEqual(2);
    expect(c.querySelector('.katex-display')).not.toBeNull();
    expect(c.querySelector('.katex-mathml annotation')?.textContent).toBe('x^2');
  });

  it('shows only images from our bucket, through their signed URL', () => {
    const c = html(`![graph](media:${IMG}) ![x](https://tracker.example/p.gif)`, {
      [IMG]: 'https://signed.example/a',
    });
    const imgs = [...c.querySelectorAll('img')];
    expect(imgs).toHaveLength(1);
    expect(imgs[0]!.getAttribute('src')).toBe('https://signed.example/a');
    expect(c.textContent).toContain('Image not available');
  });

  it('marks Tamil text for the Tamil font', () => {
    const c = render(<RichText lang="ta">இந்தியா</RichText>).container;
    const el = c.querySelector('[lang="ta"]');
    expect(el?.className).toContain('font-tamil');
  });

  it('lists the media a text uses', () => {
    expect(mediaNamesIn(`a ![](media:${IMG}) b`, null, `![](media:../x.png) ![](media:${IMG})`)).toEqual([
      IMG,
    ]);
  });
});

describe('promoteDisplayMath', () => {
  it('turns a one-line $$…$$ into a display block and leaves inline maths alone', () => {
    expect(promoteDisplayMath('a\n$$x+1$$\nb $y$')).toBe('a\n$$\nx+1\n$$\nb $y$');
    expect(promoteDisplayMath('cost $$5 and $$6')).toBe('cost $$5 and $$6');
  });
});
