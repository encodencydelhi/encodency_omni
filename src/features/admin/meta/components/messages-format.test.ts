import test from "node:test";
import assert from "node:assert/strict";
import { customerTime, safeAttachmentUrl, windowLabel } from "./messages-format";

test("reply badges describe the server-enforced windows", () => {
  assert.equal(windowLabel({ kind: "standard", expiresAt: null, daysLeft: 0 }), "Reply window open");
  assert.equal(windowLabel({ kind: "human_agent", expiresAt: null, daysLeft: 3 }), "Human agent only (3 days left)");
  assert.equal(windowLabel({ kind: "closed", expiresAt: null, daysLeft: 0 }), "Closed");
});
test("customer local time accepts zero and fractional UTC offsets without inventing missing data", () => {
  const now = Date.parse("2026-12-28T12:00:00Z");
  assert.match(customerTime(0, now)!, /12:00.*UTC\+0/);
  assert.match(customerTime(5.5, now)!, /05:30.*UTC\+5.5/);
  assert.equal(customerTime(null, now), null);
  assert.equal(customerTime(NaN, now), null);
  assert.equal(customerTime(25, now), null);
});
test("attachment links permit only HTTPS", () => {
  assert.equal(safeAttachmentUrl("https://example.test/photo"), "https://example.test/photo");
  for (const url of [null, "javascript:alert(1)", "http://example.test", "data:text/html,test"]) assert.equal(safeAttachmentUrl(url), null);
});
