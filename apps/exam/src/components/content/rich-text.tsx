import 'katex/dist/katex.min.css';
import Markdown, { defaultUrlTransform, type Components } from 'react-markdown';
import rehypeKatex from 'rehype-katex';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import { MEDIA_PREFIX, mediaNameOf, promoteDisplayMath } from '@/lib/questions/media';

export { mediaNamesIn, promoteDisplayMath } from '@/lib/questions/media';

/**
 * Question content (PLAN §6.9, TEST-PLAN QB-09): markdown with no raw HTML, maths with KaTeX, and a
 * sanitiser in front of KaTeX. Images only from our private bucket: authors write `![](media:<uuid>.png)`
 * and the caller passes signed URLs for those names; any other image source is dropped.
 */

const schema = {
  ...defaultSchema,
  protocols: { ...defaultSchema.protocols, src: ['media'], href: ['http', 'https', 'mailto'] },
  attributes: {
    ...defaultSchema.attributes,
    // remark-math marks maths as <code class="language-math math-inline|math-display">; rehype-katex needs those classes.
    code: [['className', /^language-./, 'math-inline', 'math-display']],
  },
};

interface RichTextProps {
  children: string | null | undefined;
  /** Signed URLs by media name. */
  mediaUrls?: Readonly<Record<string, string>>;
  lang?: 'en' | 'ta';
  inline?: boolean;
  className?: string;
}

export function RichText({ children, mediaUrls = {}, lang, inline = false, className = '' }: RichTextProps) {
  const components: Components = {
    // Only absolute web and mail links; anything else (relative, protocol-relative) stays plain text.
    a: ({ href, children: c }) =>
      href && /^(https?:\/\/|mailto:)/i.test(href) ? (
        <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="text-info underline">
          {c}
        </a>
      ) : (
        <span>{c}</span>
      ),
    img: ({ src, alt }) => {
      const name = mediaNameOf(typeof src === 'string' ? src : undefined);
      const url = name ? mediaUrls[name] : undefined;
      if (!url) {
        return (
          <span className="inline-flex rounded-[6px] border border-dashed border-line px-2 py-1 text-xs text-ink-3">
            Image not available
          </span>
        );
      }
      // Signed, short-lived URLs from our own bucket; next/image would need a remote pattern per project.
      return (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={alt ?? ''} className="my-2 max-h-80 max-w-full rounded-[6px]" loading="lazy" />
      );
    },
    ...(inline ? { p: ({ children: c }) => <>{c}</> } : {}),
  };

  const Wrapper = inline ? 'span' : 'div';
  return (
    <Wrapper lang={lang} className={`rich-text ${lang === 'ta' ? 'font-tamil' : ''} ${className}`.trim()}>
      <Markdown
        skipHtml
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[[rehypeSanitize, schema], rehypeKatex]}
        urlTransform={(url) => (url.startsWith(MEDIA_PREFIX) ? url : defaultUrlTransform(url))}
        components={components}
      >
        {promoteDisplayMath(children ?? '')}
      </Markdown>
    </Wrapper>
  );
}
