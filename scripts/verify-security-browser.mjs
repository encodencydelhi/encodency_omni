/* Local production smoke test. Synthetic login API; no provider calls, database access or deployment. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import { chromium } from '../../backend/node_modules/playwright-core/index.mjs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const root = path.resolve(__dirname, '..');
const origin = 'http://127.0.0.1:3109';
async function main() {
  await new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once('error', reject);
    probe.listen(3109, '127.0.0.1', () => probe.close(resolve));
  });
  const executablePath = [process.env.SECURITY_CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(value => value && fs.existsSync(value));
  assert.ok(executablePath, 'A local Chromium browser is required.');
  const child = spawn(process.execPath, [require.resolve('next/dist/bin/next'), 'start', '-p', '3109', '-H', '127.0.0.1'], {
    cwd: root, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, NODE_ENV: 'production', NEXT_DIST_DIR: '.next-security', NEXT_TELEMETRY_DISABLED: '1', BACKEND_ORIGIN: 'http://127.0.0.1:1', APP_BASE_URL: origin },
  });
  let output = '';
  child.stdout.on('data', bytes => { output += bytes; });
  child.stderr.on('data', bytes => { output += bytes; });
  let browser;
  try {
    let ready = false;
    for (let attempt = 0; attempt < 100; attempt++) {
      if (child.exitCode !== null) throw new Error(`Local server exited: ${output.slice(-1500)}`);
      try { ready = (await fetch(`${origin}/login`)).status === 200; } catch {}
      if (ready) break;
      await new Promise(resolve => setTimeout(resolve, 200));
    }
    assert.ok(ready, `Local server did not start: ${output.slice(-1500)}`);
    const first = await fetch(`${origin}/login`), html = await first.text();
    const csp = first.headers.get('content-security-policy');
    assert.ok(csp);
    const nonce = /'nonce-([^']+)'/.exec(csp)?.[1];
    assert.ok(nonce);
    assert.ok(html.includes(`nonce="${nonce}"`), 'Rendered framework scripts must carry the response nonce.');
    assert.equal(first.headers.get('x-frame-options'), 'DENY');
    assert.equal(first.headers.get('x-content-type-options'), 'nosniff');
    const second = await fetch(`${origin}/login`);
    assert.notEqual(second.headers.get('content-security-policy'), csp, 'Every request needs a fresh nonce.');
    browser = await chromium.launch({ executablePath, headless: true, args: ['--disable-background-networking'] });
    const context = await browser.newContext();
    await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`${origin}/login`, { waitUntil: 'networkidle' });
    const email = page.locator('input[type="email"]').first();
    await email.fill('security-check@example.test');
    assert.equal(await email.inputValue(), 'security-check@example.test');
    assert.equal(errors.length, 0, errors.join('\n'));
    await page.evaluate(() => {
      globalThis.__securityXss = false;
      const img = document.createElement('img');
      img.setAttribute('onerror', 'globalThis.__securityXss=true');
      img.src = '/synthetic-missing-security-image';
      document.body.append(img);
    });
    await page.waitForLoadState('networkidle');
    assert.equal(await page.evaluate(() => globalThis.__securityXss), false, 'Inline event handlers must be blocked by CSP.');
    const invitationContext=await browser.newContext();
    const token='a'.repeat(64),emailAddress='invited@example.test';let authenticated=false,finalized=false;
    await invitationContext.route('**/*',async route=>{
      const url=new URL(route.request().url());
      if(url.origin!==origin)return route.abort();
      if(!url.pathname.startsWith('/api/'))return route.continue();
      const respond=(status,body)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
      if(url.pathname.endsWith('/users/me'))return authenticated?respond(200,{id:'synthetic-user',email:emailAddress,name:'Synthetic',platformRole:null,totpEnabled:true,memberships:[]}):respond(401,{message:'No synthetic session.'});
      if(url.pathname.endsWith('/invitations/validate')){
        assert.equal(route.request().postDataJSON().token,token);
        return respond(200,{valid:true,email:emailAddress,companyName:'Synthetic Company',systemRole:'VIEWER',expiresAt:new Date(Date.now()+3600000).toISOString(),accountExists:true});
      }
      if(url.pathname.endsWith('/auth/login'))return respond(200,{status:'challenge',challengeType:'totp',challengeToken:'synthetic-challenge',expiresAt:new Date(Date.now()+300000).toISOString()});
      if(url.pathname.endsWith('/auth/verify-totp')){
        assert.equal(route.request().headers().authorization,'Bearer synthetic-challenge');
        assert.equal(route.request().postDataJSON().code,'123456');authenticated=true;return respond(200,{status:'authenticated'});
      }
      if(url.pathname.endsWith('/invitations/finalize')){
        assert.ok(authenticated);assert.equal(route.request().postDataJSON().token,token);finalized=true;
        return respond(200,{status:'accepted',companyId:'synthetic-company'});
      }
      return respond(404,{message:'Synthetic smoke API: route unavailable.'});
    });
    const invite=await invitationContext.newPage();invite.on('pageerror',error=>errors.push(error.message));
    await invite.goto(`${origin}/accept-invitation?token=${token}`);
    await invite.getByRole('link',{name:'Sign in to accept'}).click();
    await invite.waitForURL(url=>url.pathname==='/login'&&url.searchParams.get('next')===`/accept-invitation?token=${token}`);
    await invite.locator('#email').fill(emailAddress);await invite.locator('#password').fill('Synthetic-only-Password1!');
    await invite.getByRole('button',{name:'Sign in',exact:true}).click();
    for(let i=1;i<=6;i++)await invite.getByRole('textbox',{name:`Digit ${i}`,exact:true}).fill(String(i));
    await invite.getByRole('button',{name:'Verify & continue'}).click();
    await invite.waitForURL(url=>url.pathname==='/accept-invitation'&&url.searchParams.get('token')===token);
    await invite.getByRole('button',{name:'Accept & Join Company'}).click();
    await invite.getByRole('heading',{name:'Welcome to the team'}).waitFor();assert.ok(finalized);
    assert.equal(errors.length,0,errors.join('\n'));
    console.log(JSON.stringify({ productionHttp: 'pass', noncePerRequest: 'pass', frameworkNonces: 'pass', loginHydration: 'pass', inlineHandlerBlocked: 'pass', invitationLoginMfaReturnFinalize:'pass (synthetic API)' }));
  } finally {
    await browser?.close();
    if (child.exitCode === null) child.kill();
  }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
