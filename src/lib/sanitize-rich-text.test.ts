import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { JSDOM } from 'jsdom';
import { sanitizeRichText, isSafeRichTextLink } from './sanitize-rich-text';

const dom = new JSDOM('');
before(() => {
  Object.defineProperty(globalThis, 'window', {
    value: dom.window,
    configurable: true,
  });
});
after(() => {
  Reflect.deleteProperty(globalThis, 'window');
  dom.window.close();
});
describe('composer HTML sanitizer', () => {
  for (const html of [
    '<p>Hello<img src=x onerror=alert(1)></p>',
    '<svg><a onload=alert(1)>bad</a></svg>',
    '<a href="jav&#x61;script:alert(1)">click</a>',
    '<p style="background:url(https://evil.test);text-align:center" onclick=alert(1)>Hello</p>',
    '<iframe srcdoc="<script>alert(1)</script>"></iframe>',
  ]) {
    it(`removes executable or embedded content: ${html}`, () => {
      const cleaned = sanitizeRichText(html);
      assert.doesNotMatch(
        cleaned,
        /<img|<svg|<iframe|onerror|onload|onclick|javascript:|background:|evil\.test/i,
      );
    });
  }
  it('keeps supported formatting and safe links', () => {
    const cleaned = sanitizeRichText(
      '<p style="text-align:center"><strong>Hello</strong> &amp; नमस्ते</p><a href="https://example.test">Read</a>',
    );
    assert.match(cleaned, /<strong>Hello<\/strong>/);
    assert.match(cleaned, /text-align: center/);
    assert.match(cleaned, /href="https:\/\/example.test"/);
  });
  it('only permits explicit safe link schemes', () => {
    for (const value of [
      'javascript:alert(1)',
      'data:text/html,test',
      '//evil.test',
      'java\nscript:alert(1)',
      '/relative',
    ])
      assert.equal(isSafeRichTextLink(value), false);
    for (const value of [
      'https://example.test',
      'http://example.test',
      'mailto:team@example.test',
      'tel:+919876543210',
    ])
      assert.equal(isSafeRichTextLink(value), true);
  });
});
