import {describe,it} from 'node:test';
import assert from 'node:assert/strict';
import {moneyMinor,parseLedgerCsv,widgetEmbed} from './growth-next-utils';
describe('Growth accounting and website embed',()=>{
 it('formats large and negative minor-unit amounts exactly',()=>{assert.equal(moneyMinor('999999999999','INR'),'INR 9,99,99,99,999.99');assert.equal(moneyMinor('-10','USD'),'-USD 0.10');});
 it('reads quoted CSV cells and retains source keys for idempotent imports',()=>{const rows=parseLedgerCsv('kind,amount,currency,occurredAt,note,externalKey\r\nSPEND,12.50,INR,2026-12-01T00:00:00Z,"Ad, campaign",report-1\r\n');assert.deepEqual(rows[0],{kind:'SPEND',amount:'12.50',currency:'INR',occurredAt:'2026-12-01T00:00:00Z',note:'Ad, campaign',externalKey:'report-1'});});
 it('rejects broken quoting, missing source keys and malformed row lengths',()=>{assert.throws(()=>parseLedgerCsv('kind,amount\nSPEND,10'));assert.throws(()=>parseLedgerCsv('kind,amount,currency,occurredAt,note,externalKey\nSPEND,1,INR,date,"unfinished,key'));assert.throws(()=>parseLedgerCsv('kind,amount,currency,occurredAt,note,externalKey\nSPEND,1'));});
 it('binds the iframe handshake to the expected child frame and app origin',()=>{const code=widgetEmbed('https://omni.example.test','widget-id');assert.ok(code.includes('event.source===frame.contentWindow'));assert.ok(code.includes('event.origin==="https://omni.example.test"'));assert.ok(code.includes('media360-widget:init'));assert.ok(!code.includes('accessToken'));});
});
