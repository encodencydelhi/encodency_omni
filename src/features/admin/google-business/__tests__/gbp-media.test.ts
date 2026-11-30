import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { GBP_MEDIA, kindOf, precheck } from "../lib/gbp-media";

const file = (bytes: number, type: string) => new File([new Uint8Array(bytes)], "x", { type });
const MB = 1024 * 1024;

describe("Google Business media limits", () => {
  it("accepts photos up to 10 MB and videos up to 40 MB", () => {
    assert.equal(GBP_MEDIA.photoInputMaxBytes, 10 * MB);
    assert.equal(GBP_MEDIA.videoMaxBytes, 40 * MB);
    assert.equal(precheck(file(9 * MB, "image/jpeg")), null);
    assert.match(precheck(file(11 * MB, "image/png"))!, /10 MB/);
    assert.equal(precheck(file(39 * MB, "video/mp4")), null);
    assert.match(precheck(file(41 * MB, "video/mp4"))!, /40 MB/);
  });
  it("refuses other types and tiny photos", () => {
    assert.equal(kindOf(file(100, "image/gif")), null);
    assert.match(precheck(file(20 * 1024, "application/pdf"))!, /JPG/);
    assert.match(precheck(file(5 * 1024, "image/jpeg"))!, /10 KB/);
    assert.equal(kindOf(file(100, "video/quicktime")), "VIDEO");
  });
});
