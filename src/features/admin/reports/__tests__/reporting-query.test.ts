import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { reportingQueryKey } from "../reporting-query";
describe("Reporting cache scope", () => {
  it("separates company, client, account, period and report surface", () => {
    const base = reportingQueryKey(
      "analytics",
      "user-a",
      "company-a",
      "client-a",
      30,
    );
    for (const key of [
      reportingQueryKey("analytics", "user-b", "company-a", "client-a", 30),
      reportingQueryKey("analytics", "user-a", "company-b", "client-a", 30),
      reportingQueryKey("analytics", "user-a", "company-a", "client-b", 30),
      reportingQueryKey("analytics", "user-a", "company-a", "client-a", 90),
      reportingQueryKey("reports", "user-a", "company-a", "client-a", 30),
    ])
      assert.notDeepEqual(key, base);
  });
  it("keeps the accessible-client overview separate from a selected client", () => {
    assert.notDeepEqual(
      reportingQueryKey("reports", "user", "company", undefined, 30),
      reportingQueryKey("reports", "user", "company", "client", 30),
    );
  });
});
