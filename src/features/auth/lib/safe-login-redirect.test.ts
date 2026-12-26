import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { safeLoginRedirect } from './safe-login-redirect';

describe('safe login continuation',()=>{
  const token='a'.repeat(64);
  it('returns an existing account to its invitation after MFA',()=>assert.equal(safeLoginRedirect(`/accept-invitation?token=${token}`,'/admin'),`/accept-invitation?token=${token}`));
  it('preserves a permitted panel deep link',()=>assert.equal(safeLoginRedirect('/admin/clients?tab=team','/admin'),'/admin/clients?tab=team'));
  for(const path of ['https://evil.test','//evil.test','/\\evil.test','/admin/../../evil','/admin/%2e%2e/%2e%2e/evil','/super-admin','/accept-invitation?token=bad',`/accept-invitation?token=${token}&next=https://evil.test`,`/accept-invitation?token=${token}&token=${token}`])it(`rejects unsafe destination ${path.slice(0,70)}`,()=>assert.equal(safeLoginRedirect(path,'/admin'),'/admin'));
});
