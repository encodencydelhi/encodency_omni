import assert from "node:assert/strict";
import test from "node:test";
import { suggestCampaignName } from "./creation-model";

test("campaign name suggestion turns a template name into Brand Event · Purpose · Date", () => {
  const at = new Date("2026-12-17T10:00:00+05:30");
  assert.equal(suggestCampaignName("ihex_f26_stall_invite_en_v1", at), "IHEX F26 · Stall Invite · 17 Dec");
  assert.equal(suggestCampaignName("yogashala_trial_offer_hi_v2", at), "Yogashala · Trial Offer · 17 Dec");
  assert.equal(suggestCampaignName("bo_25_visitor_reg_en", at), "BO 25 · Visitor Reg · 17 Dec");
});

test("template rejection codes are explained in plain words", async () => {
  const { rejectionText } = await import("./creation-model");
  assert.match(rejectionText("INCORRECT_CATEGORY"), /Marketing, not Utility/);
  assert.match(rejectionText("none"), /did not give a reason/);
  assert.equal(rejectionText("SOMETHING_NEW"), "Meta's reason: SOMETHING_NEW");
});
