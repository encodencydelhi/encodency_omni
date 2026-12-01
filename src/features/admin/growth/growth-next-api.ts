import { apiClient } from "@/lib/api/client";
import { companyScopeHeaders } from "@/lib/api/company-scope";
import type { Quote } from "./growth-api";
export interface GrowthPolicy {
  revision: number;
  aiMonthlyLimit: number | null;
  warningPercent: number;
  factValidity: Record<string, string>;
  widgetKey: string | null;
  widget: {
    enabled?: boolean;
    aiReplies?: boolean;
    origins?: string[];
    sections?: string[];
    greeting?: string;
  };
}
export interface BudgetState {
  policy: GrowthPolicy;
  budget: {
    limit: number | null;
    used: number;
    reserved: number;
    available: number | null;
    warning: boolean;
    from: string;
    to: string;
  };
  company: { remaining: { aiTokens: number }; reservedAiTokens: number };
}
export interface LedgerRow {
  id: string;
  kind: string;
  amountMinor: string;
  currency: string;
  minutes: number | null;
  occurredAt: string;
  note: string;
  campaignId: string | null;
  externalKey: string;
}
export interface LedgerReport {
  items: LedgerRow[];
  hasMore: boolean;
  currencies: {
    currency: string;
    revenueMinor: string;
    costMinor: string;
    marginMinor: string;
    minutes: number;
    entryCount: number;
  }[];
  campaigns: {
    campaignId: string;
    name: string;
    currency: string;
    amountMinor: string;
    leads: number;
    costPerLeadMinor: string | null;
  }[];
  note: string;
}
export interface ThreadSummary {
  id: string;
  status: string;
  unreadCount: number;
  lastMessageAt: string | null;
  mode: string;
  contact: { id: string; name: string; phone: string } | null;
}
export interface ThreadData {
  conversation: {
    id: string;
    status: string;
    unreadCount: number;
    mode: string;
  };
  contact: {
    name: string;
    phone: string;
    consent: boolean;
    suppressed: boolean;
  } | null;
  messages: {
    id: string;
    body: string;
    direction: string;
    kind: string;
    status: string;
    createdAt: string;
    failureCode: string | null;
  }[];
  nextCursor: string | null;
  serviceWindowOpen: boolean;
  canReply: boolean;
}
export interface PublishedPost {
  id: string;
  draftId: string;
  contentSnapshot: string;
  channel: string;
  publishedAt: string | null;
  metrics: {
    impressions: number;
    engagements: number;
    clicks: number;
    capturedAt: string;
    source: string;
  } | null;
}
export interface ReuseArtifact {
  id: string;
  payload: { state: string; content?: string; reviewNotes?: string[] };
  result?: { draftId?: string } | null;
}
export function growthNextApi(companyId: string, clientId: string) {
  const headers = companyScopeHeaders(companyId, { "x-client-id": clientId });
  const call = <T>(
    method: "GET" | "POST" | "PATCH" | "DELETE",
    path: string,
    body?: unknown,
    query?: Record<string, string | number | undefined>,
    signal?: AbortSignal,
  ) =>
    apiClient.request<T>({
      method,
      path: `/growth-next${path}`,
      headers,
      body,
      query,
      signal,
      cache: "no-store",
    });
  return {
    policy: (signal?: AbortSignal) =>
      call<GrowthPolicy>("GET", "/policy", undefined, undefined, signal),
    budget: (signal?: AbortSignal) =>
      call<BudgetState>("GET", "/budget", undefined, undefined, signal),
    saveBudget: (body: unknown) => call<GrowthPolicy>("PATCH", "/budget", body),
    saveValidity: (body: unknown) =>
      call<GrowthPolicy>("PATCH", "/validity", body),
    saveWidget: (body: unknown) => call<GrowthPolicy>("PATCH", "/widget", body),
    enquiries: (signal?: AbortSignal) =>
      call<{
        items: {
          id: string;
          leadId: string;
          sourceOrigin: string;
          createdAt: string;
        }[];
      }>("GET", "/enquiries", undefined, undefined, signal),
    ledger: (from: string, to: string, signal?: AbortSignal) =>
      call<LedgerReport>("GET", "/ledger", undefined, { from, to }, signal),
    importLedger: (rows: unknown[]) =>
      call<{ added: number; existing: number }>("POST", "/ledger/import", {
        rows,
      }),
    voidEntry: (id: string) =>
      call("DELETE", `/ledger/${encodeURIComponent(id)}`),
    threads: (cursor?: string, signal?: AbortSignal) =>
      call<{ items: ThreadSummary[]; nextCursor: string | null; mode: string }>(
        "GET",
        "/conversations",
        undefined,
        { cursor },
        signal,
      ),
    thread: (id: string, cursor?: string, signal?: AbortSignal) =>
      call<ThreadData>(
        "GET",
        `/conversations/${encodeURIComponent(id)}`,
        undefined,
        { cursor },
        signal,
      ),
    markRead: (id: string) =>
      call("PATCH", `/conversations/${encodeURIComponent(id)}/read`),
    reply: (id: string, body: unknown) =>
      call<{ id: string; status: string; note: string }>(
        "POST",
        `/conversations/${encodeURIComponent(id)}/reply`,
        body,
      ),
    published: (signal?: AbortSignal) =>
      call<{ items: PublishedPost[]; hasMore: boolean; note: string }>(
        "GET",
        "/published",
        undefined,
        undefined,
        signal,
      ),
    performance: (body: unknown) => call("POST", "/performance", body),
    reuseQuote: (body: unknown) => call<Quote>("POST", "/reuse/estimate", body),
    reuseGenerate: (body: unknown) =>
      call<ReuseArtifact>("POST", "/reuse/generate", body),
    reuseApply: (id: string) =>
      call<{ draftId: string }>(
        "POST",
        `/reuse/${encodeURIComponent(id)}/apply`,
      ),
  };
}
export type GrowthNextApi = ReturnType<typeof growthNextApi>;
