import createDOMPurify from 'dompurify';

let purifier: ReturnType<typeof createDOMPurify> | undefined;

export function isSafeRichTextLink(value: string): boolean {
  // Reject whitespace/control obfuscation and relative links in the editor's URL prompt.
  if (/[\u0000-\u0020\u007f]/.test(value)) return false;
  try {
    return ['https:', 'http:', 'mailto:', 'tel:'].includes(
      new URL(value).protocol,
    );
  } catch {
    return false;
  }
}

/** Only call in the browser; SSR has no contentEditable DOM to populate. */
export function sanitizeRichText(html: string): string {
  if (typeof window === 'undefined') return '';
  purifier ??= createDOMPurify(window);
  const clean = purifier.sanitize(html, {
    ALLOWED_TAGS: [
      'p',
      'div',
      'br',
      'strong',
      'b',
      'em',
      'i',
      'u',
      's',
      'strike',
      'span',
      'a',
      'ul',
      'ol',
      'li',
      'blockquote',
      'pre',
      'code',
      'h1',
      'h2',
      'h3',
      'mark',
    ],
    ALLOWED_ATTR: [
      'href',
      'title',
      'style',
      'class',
      'data-spell-typo',
      'data-word',
    ],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  });
  const template = window.document.createElement('template');
  template.innerHTML = clean;
  for (const element of template.content.querySelectorAll('*')) {
    const alignment = (element as HTMLElement).style.textAlign;
    element.removeAttribute('style');
    if (['left', 'center', 'right', 'justify'].includes(alignment))
      (element as HTMLElement).style.textAlign = alignment;
    if (element.tagName === 'A') {
      const href = element.getAttribute('href');
      if (href && !isSafeRichTextLink(href)) element.removeAttribute('href');
    }
    if (
      element.tagName !== 'MARK' ||
      element.getAttribute('data-spell-typo') !== 'true'
    ) {
      element.removeAttribute('class');
      element.removeAttribute('data-spell-typo');
      element.removeAttribute('data-word');
    } else {
      element.setAttribute('class', 'spell-typo-gmail');
    }
  }
  return template.innerHTML;
}
