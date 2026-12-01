import { apiClient } from "@/lib/api/client";
import { companyScopeHeaders } from "@/lib/api/company-scope";

export interface AiCreditHistoryItem {
  id: string;
  source: string | null;
  requestId: string | null;
  createdAt: string;
  updatedAt: string;
  periodEnd: string;
  status: "pending" | "needs_review" | "used" | "released" | "estimated";
  used: number;
  reserved: number;
  released: number;
}
export interface AiCreditHistoryPage {
  items: AiCreditHistoryItem[];
  nextCursor: string | null;
}

export const AI_CREDIT_SOURCE_LABELS: Record<string, string> = {
  content_reuse: "Content reuse",
  website_widget: "Website enquiry assistant",
  campaign_kit: "Campaign kit",
  brain_document: "Document → Brain",
  fact_check: "Fact checker",
  inbox_reply: "Inbox reply",
  content: "AI content",
  structured: "AI assistant",
  client_brain: "AI Brain",
  image: "AI image",
  image_edit: "Image edit",
  automation: "Automation AI",
  whatsapp: "WhatsApp AI",
  google_business: "Google Business AI",
  linkedin: "LinkedIn AI",
  meta_social: "Facebook / Instagram AI",
  youtube: "YouTube AI",
};
export const AI_CREDIT_STATUS_LABELS: Record<
  AiCreditHistoryItem["status"],
  string
> = {
  pending: "Pending",
  needs_review: "Needs review",
  used: "Used",
  released: "Released",
  estimated: "Estimated usage",
};

export const aiCreditHistoryApi = {
  list(
    companyId: string,
    options: { cursor?: string | null; status?: "all" | "pending" } = {},
    signal?: AbortSignal,
  ) {
    const query = new URLSearchParams({
      limit: "20",
      status: options.status ?? "all",
    });
    if (options.cursor) query.set("cursor", options.cursor);
    return apiClient.request<AiCreditHistoryPage>({
      method: "GET",
      path: `/billing/ai-credits/history?${query}`,
      headers: companyScopeHeaders(companyId),
      signal,
    });
  },
};
