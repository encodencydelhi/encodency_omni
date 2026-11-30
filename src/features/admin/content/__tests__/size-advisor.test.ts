import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { adviseSizes, nearestRatio } from "../lib/size-advisor";

describe("media size advice", () => {
  it("recognises common shapes", () => {
    assert.equal(nearestRatio(1080, 1350), "4:5");
    assert.equal(nearestRatio(1080, 1920), "9:16");
    assert.equal(nearestRatio(1200, 627), "1.91:1");
    assert.equal(nearestRatio(1000, 300), "custom");
  });

  it("gives each platform its best size and one shape for all", () => {
    const advice = adviseSizes(["instagram", "facebook", "linkedin"], { instagram: "feed-post", facebook: "feed-post", linkedin: "image-post" }, []);
    assert.equal(advice.platforms.length, 3);
    assert.match(advice.platforms[0]!.recommended, /1080 × 1350/);
    assert.ok(advice.common, "a shared shape exists");
    for (const p of advice.platforms) assert.ok(p.accepted.includes(advice.common!.ratio));
  });

  it("flags files that do not fit a platform and low resolution", () => {
    const advice = adviseSizes(["instagram", "youtube"], { instagram: "reel", youtube: "short" }, [
      { id: "a", name: "wide.jpg", width: 1920, height: 1080, type: "image" },
      { id: "b", name: "tall.mp4", width: 720, height: 1280, type: "video" },
      { id: "c", name: "doc.pdf", type: "document" },
    ]);
    assert.equal(advice.common?.ratio, "9:16");
    assert.equal(advice.files.length, 2);
    assert.deepEqual(advice.files[0]!.misfits.map((m) => m.platform), ["instagram", "youtube"]);
    assert.equal(advice.files[1]!.misfits.length, 0);
    assert.equal(advice.files[1]!.lowResolution, true);
  });
});
