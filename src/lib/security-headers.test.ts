import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { contentSecurityPolicy } from './security-headers';

describe('document CSP', () => {
  it('requires the request nonce and blocks inline handlers, plugins and framing in production', () => {
    const csp = contentSecurityPolicy('synthetic-nonce', false);
    assert.match(
      csp,
      /script-src 'self' 'nonce-synthetic-nonce' 'strict-dynamic';/,
    );
    assert.match(csp, /script-src-attr 'none'/);
    assert.match(csp, /frame-ancestors 'none'/);
    assert.match(csp, /object-src 'none'/);
    assert.doesNotMatch(csp, /unsafe-eval/);
    assert.match(csp, /upgrade-insecure-requests/);
  });
  it('only allows embedding for the public enquiry widget', () => {
    assert.match(
      contentSecurityPolicy('nonce', false, true),
      /frame-ancestors https:/,
    );
    assert.match(contentSecurityPolicy('nonce', true), /unsafe-eval/);
  });
});
