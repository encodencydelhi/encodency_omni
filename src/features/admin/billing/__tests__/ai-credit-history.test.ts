import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

process.env.NEXT_PUBLIC_DATA_SOURCE = "api";
process.env.NEXT_PUBLIC_API_BASE_URL = "/api/v1";
const { aiCreditHistoryApi, AI_CREDIT_SOURCE_LABELS, AI_CREDIT_STATUS_LABELS } = await import("../billing-data/ai-credit-history-api");
const { HttpTransport } = await import("@/lib/api/http-transport");
const { ApiError } = await import("@/types/api");
const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

describe("AI credits history and quota error contracts", () => {
  it("scopes paginated history to the selected company and supports pending requests", async () => {
    const controller = new AbortController();
    globalThis.fetch = async (url, init) => {
      const parsed = new URL(String(url), "https://app.test");
      assert.equal(parsed.pathname, "/api/v1/billing/ai-credits/history");
      assert.equal(parsed.searchParams.get("status"), "pending");
      assert.equal(parsed.searchParams.get("cursor"), "next+page=");
      assert.equal(parsed.searchParams.get("limit"), "20");
      assert.equal(new Headers(init?.headers).get("x-company-id"), "company-a");
      assert.equal(init?.signal, controller.signal);
      return Response.json({ items: [{ id: "hold-one", status: "needs_review", used: 0, reserved: 2000, released: 0 }], nextCursor: null });
    };
    const page = await aiCreditHistoryApi.list("company-a", { cursor: "next+page=", status: "pending" }, controller.signal);
    assert.equal(page.items[0]!.reserved, 2000);
    assert.equal(page.items[0]!.used, 0);
  });
  it("refuses an empty company and never makes an unscoped request", () => {
    let fetched = false;
    globalThis.fetch = async () => { fetched = true; return Response.json({}); };
    assert.throws(() => aiCreditHistoryApi.list(""), (error: unknown) => ApiError.isApiError(error) && error.code === "NO_COMPANY_SELECTED");
    assert.equal(fetched, false);
  });
  it("keeps quota numbers and the actionable backend message for existing AI error toasts", async () => {
    const message = "This request needs at least 800 AI credits, but only 500 are available. 2,000 credits are reserved for pending requests. Check AI credit history in Billing.";
    globalThis.fetch = async () => Response.json({ message, code: "entitlement_exceeded", reason: "insufficient_ai_credits", featureKey: "AI_TOKENS", available: 500, reserved: 2000, minimumRequired: 800 }, { status: 402 });
    await assert.rejects(new HttpTransport("/api/v1").request({ method: "POST", path: "/client-brain/draft", headers: { "x-company-id": "company-a" }, body: {} }), (error: unknown) => {
      assert.ok(ApiError.isApiError(error));
      assert.equal(error.message, message);
      assert.equal(error.reason, "insufficient_ai_credits");
      assert.equal(error.detail("available"), 500);
      assert.equal(error.detail("reserved"), 2000);
      return true;
    });
  });
  it("distinguishes pending capacity and legacy estimated usage from verified consumption", () => {
    assert.equal(AI_CREDIT_SOURCE_LABELS.client_brain, "AI Brain");
    assert.equal(AI_CREDIT_STATUS_LABELS.needs_review, "Needs review");
    assert.equal(AI_CREDIT_STATUS_LABELS.estimated, "Estimated usage");
    assert.equal(AI_CREDIT_STATUS_LABELS.released, "Released");
  });
});
