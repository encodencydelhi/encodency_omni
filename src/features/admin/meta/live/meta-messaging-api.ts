import { apiClient } from "@/lib/api/client";
import { metaClientHeaders } from "./meta-scope";
import type { SocialPlatform } from "./meta-social-api";

export interface MessageWindow { kind: "standard" | "human_agent" | "closed"; expiresAt: string | null; daysLeft: number }
export interface DirectMessage {
  id: string; metaMessageId: string; direction: "inbound" | "outbound"; text: string;
  attachments: Array<{ type: string; url: string | null }>; sentAt: string;
  deliveredAt: string | null; readAt: string | null; humanAgent: boolean;
}
export interface Conversation {
  id: string; participantId: string; participantName: string | null; locale: string | null;
  timezone: number | null; profileError: string | null; assignedMembershipId: string | null;
  assignedMember?: { user: { name: string | null } } | null;
  status: "open" | "closed"; lastInboundAt: string | null; lastMessageAt: string | null;
  unread: boolean; window: MessageWindow; messages?: DirectMessage[];
}
export interface MessagingList {
  conversations: Conversation[]; hasMore: boolean; accountName: string; membershipId: string;
  profileMissing: string[];
  permissions: { canRead: boolean; canWrite: boolean; missing: string[] };
  abilities: { canSend: boolean; canDraft: boolean; canSaveLead: boolean; canSync: boolean; canAssign: boolean };
}
export interface MessageThread { conversation: Conversation; messages: DirectMessage[]; nextBefore: string | null }

/** Always bind the client explicitly, including when the Meta workspace is in company view. */
export function messagingApi(companyId: string, clientId: string, platform: SocialPlatform, accountId: string) {
  const base = `/integrations/meta-messaging/${platform}/${encodeURIComponent(accountId)}`;
  const headers = () => ({ ...metaClientHeaders(companyId), "x-client-id": clientId });
  const post = <T,>(path: string, body: unknown = {}, signal?: AbortSignal) => apiClient.request<T>({ method: "POST", path: `${base}${path}`, headers: headers(), body, signal });
  return {
    subscription: (signal?: AbortSignal) => apiClient.request<MessagingSubscription>({ method: "GET", path: `${base}/subscription`, headers: headers(), signal }),
    enableSubscription: () => post<MessagingSubscription>("/subscription"),
    list: (status: string, mine: boolean, offset: number, signal?: AbortSignal) => apiClient.request<MessagingList>({ method: "GET", path: base, headers: headers(), query: { status: status || undefined, mine: String(mine), offset }, signal }),
    thread: (id: string, before?: string, signal?: AbortSignal) => apiClient.request<MessageThread>({ method: "GET", path: `${base}/${encodeURIComponent(id)}`, headers: headers(), query: { before }, signal }),
    sync: (after?: string, signal?: AbortSignal) => post<{ stored: number; nextCursor: string | null }>("/sync", { after }, signal),
    members: (signal?: AbortSignal) => apiClient.request<Array<{ id: string; name: string }>>({ method: "GET", path: `${base}/members`, headers: headers(), signal }),
    send: (id: string, text: string, humanAgent: boolean) => post(`/${id}/send`, { text, humanAgent }),
    assign: (id: string, assignedMembershipId: string | null) => post(`/${id}/assign`, { assignedMembershipId }),
    status: (id: string, status: "open" | "closed") => post(`/${id}/status`, { status }),
    viewed: (id: string) => post(`/${id}/viewed`),
    suggest: (id: string) => post<{ text: string; tokensConsumed: number }>(`/${id}/suggest`),
    lead: (id: string) => post<{ leadId: string; created: boolean }>(`/${id}/lead`),
  };
}
export type MessagingApi = ReturnType<typeof messagingApi>;
export interface MessagingSubscription { state: 'on' | 'off' | 'permission_required' | 'unavailable'; fields: string[]; reason: string | null }
