import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkShort, SHORT_MAX_SECONDS } from "../lib/shorts";

describe("YouTube Shorts rules", () => {
  it("blocks Shorts longer than 60 seconds", () => {
    assert.equal(SHORT_MAX_SECONDS, 60);
    assert.equal(checkShort(60, 1080, 1920).blocking.length, 0);
    assert.match(checkShort(61, 1080, 1920).blocking[0]!, /60 seconds/);
  });
  it("blocks landscape files and advises on shape and resolution", () => {
    assert.match(checkShort(30, 1920, 1080).blocking[0]!, /landscape/);
    assert.deepEqual(checkShort(30, 1080, 1080), { blocking: [], advice: [] });
    assert.match(checkShort(30, 1080, 1350).advice[0]!, /1080 × 1920/);
    assert.match(checkShort(30, 480, 854).advice.join(" "), /low resolution/);
  });
  it("waits for the duration before judging it", () => {
    assert.deepEqual(checkShort(null, null, null), { blocking: [], advice: [] });
  });
});
