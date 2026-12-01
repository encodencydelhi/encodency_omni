import { apiClient } from "@/lib/api/client";
import { companyScopeHeaders } from "@/lib/api/company-scope";
export interface Quote {
  estimatedCredits: number;
  minimumCredits: number;
  availableCredits: number;
  reservedCredits: number;
  canGenerate: boolean;
  quoteHash: string;
  estimateOnly: true;
}
export interface Artifact {
  id: string;
  kind: string;
  label: string;
  revision: number;
  appliedAt: string | null;
  createdAt: string;
  payload?: Record<string, unknown>;
  result?: Record<string, unknown> | null;
}
export interface CrmRow {
  id: string;
  name: string;
  status: string | null;
  value: string | null;
  payload: Record<string, unknown>;
  dueAt: string | null;
}
export interface Campaign {
  id: string;
  name: string;
  status: string;
}
export interface Draft {
  id: string;
  title: string | null;
  content: string;
  revision: number;
  reviewStatus: string;
}
export interface Share {
  id: string;
  kind: string;
  label: string;
  draftId: string | null;
  draftRevision: number | null;
  decision: string | null;
  feedback: string | null;
  reviewerName: string | null;
  expiresAt: string;
  revokedAt: string | null;
}
export interface Workspace {
  client: { id: string; name: string; displayName: string | null };
  leads: CrmRow[];
  deals: CrmRow[];
  campaigns: Campaign[];
  drafts: Draft[];
  members: { id: string; name: string; userId: string }[];
  artifacts: Artifact[];
  shares: Share[];
  coverage: Record<string, boolean>;
}
export interface InboxItem {
  key: string;
  platform: string;
  text: string;
  at: string;
  href: string;
  snippetOnly: boolean;
  canDraft: boolean;
  priority: string;
  signal: { hot: boolean; reason: string | null };
  state: {
    status: string;
    priority: string;
    assignedMembershipId: string | null;
    revision: number;
  };
}
export interface Action {
  id: string;
  title: string;
  reason: string;
  href: string;
  clientId: string;
  priority: number;
}
export interface Revenue {
  items: {
    leadId: string;
    name: string;
    campaignId: string | null;
    dealId: string | null;
    source: string | null;
    won: boolean;
    amount: number | null;
    currency: string | null;
    timeline: { at: string; type: string; label: string }[];
  }[];
  bookedRevenueByCurrency: Record<string, number>;
  wonDealCount: number;
  unattributedLeads: number;
  coverage: Record<string, boolean>;
}
export interface Comparison {
  items: {
    id: string;
    name: string;
    status: string;
    budget: { amount: string; currency: string } | null;
    linkedLeads: number;
    wonDeals: number;
    bookedRevenueByCurrency: Record<string, number>;
    drafts: number;
  }[];
  note: string;
}
export interface AiInput {
  task: "campaign_kit" | "document" | "fact_check" | "reply";
  text?: string;
  artifactId?: string;
  sourceKey?: string;
  compact: boolean;
}
export function growthApi(companyId: string, clientId?: string) {
  const headers = companyScopeHeaders(
    companyId,
    clientId ? { "x-client-id": clientId } : {},
  );
  const call = <T>(
    method: "GET" | "POST" | "PATCH" | "DELETE",
    path: string,
    body?: unknown,
    signal?: AbortSignal,
  ) =>
    apiClient.request<T>({
      method,
      path: `/growth${path}`,
      headers,
      body,
      signal,
      cache: "no-store",
    });
  return {
    status: (signal?: AbortSignal) =>
      call<{ ready: boolean }>("GET", "/status", undefined, signal),
    workspace: (signal?: AbortSignal) =>
      call<Workspace>("GET", "/workspace", undefined, signal),
    inbox: (signal?: AbortSignal) =>
      call<{ items: InboxItem[]; coverage: Record<string, unknown> }>(
        "GET",
        "/inbox",
        undefined,
        signal,
      ),
    updateInbox: (item: InboxItem, patch: Record<string, unknown>) =>
      call("PATCH", "/inbox", {
        sourceKey: item.key,
        expectedRevision: item.state.revision,
        ...patch,
      }),
    followUp: (sourceKey: string) =>
      call("POST", "/inbox/follow-up", { sourceKey }),
    settings: (signal?: AbortSignal) =>
      call<{ hotLeadAlerts: boolean }>("GET", "/settings", undefined, signal),
    saveSettings: (hotLeadAlerts: boolean) =>
      call("PATCH", "/settings", { hotLeadAlerts }),
    actions: (signal?: AbortSignal) =>
      call<{ items: Action[]; daily: Action[] }>(
        "GET",
        "/actions",
        undefined,
        signal,
      ),
    agency: (cursor?: string, signal?: AbortSignal) =>
      apiClient.request<{
        items: {
          client: { id: string; name: string; displayName: string | null };
          actions: Action[];
        }[];
        nextCursor: string | null;
      }>({
        method: "GET",
        path: "/growth/agency",
        headers,
        query: { cursor, limit: 20 },
        signal,
        cache: "no-store",
      }),
    revenue: (signal?: AbortSignal) =>
      call<Revenue>("GET", "/revenue", undefined, signal),
    attribute: (
      leadId: string,
      campaignId: string | null,
      dealId: string | null,
    ) => call("POST", "/attribution", { leadId, campaignId, dealId }),
    compare: (campaignIds: string[]) =>
      call<Comparison>("POST", "/compare", { campaignIds }),
    upload: (file: File) => {
      const form = new FormData();
      form.append("file", file);
      return call<Artifact>("POST", "/documents", form);
    },
    artifacts: (kind: string, cursor?: string, signal?: AbortSignal) =>
      apiClient.request<{ items: Artifact[]; nextCursor: string | null }>({
        method: "GET",
        path: "/growth/artifacts",
        headers,
        query: { kind, cursor, limit: 20 },
        signal,
        cache: "no-store",
      }),
    artifact: (id: string, signal?: AbortSignal) =>
      call<Artifact>(
        "GET",
        `/artifacts/${encodeURIComponent(id)}`,
        undefined,
        signal,
      ),
    removeArtifact: (id: string) =>
      call("DELETE", `/artifacts/${encodeURIComponent(id)}`),
    applyKit: (artifact: Artifact) =>
      call<{
        alreadyApplied: boolean;
        result: {
          campaignId: string;
          drafts: { id: string; title: string; dayOffset: number }[];
          whatsapp: string;
        };
      }>("POST", `/artifacts/${artifact.id}/apply-kit`, {
        expectedRevision: artifact.revision,
      }),
    quote: (input: AiInput, signal?: AbortSignal) =>
      call<Quote>("POST", "/ai/estimate", input, signal),
    generate: (input: AiInput, quoteHash: string) =>
      call<Artifact>("POST", "/ai/generate", { ...input, quoteHash }),
    share: (
      kind: "approval" | "report",
      label: string,
      draftId?: string,
      days = 7,
    ) =>
      call<{ id: string; path: string; expiresAt: string }>("POST", "/shares", {
        kind,
        label,
        draftId,
        days,
      }),
    revoke: (id: string) => call("DELETE", `/shares/${id}`),
  };
}
export type GrowthApi = ReturnType<typeof growthApi>;
export const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
export const string = (value: unknown) =>
  typeof value === "string" ? value : "";
export const message = (error: unknown) =>
  error instanceof Error
    ? error.message
    : "The request could not be completed.";
