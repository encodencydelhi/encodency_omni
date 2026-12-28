import { apiClient } from "@/lib/api/client";
import { metaClientHeaders } from "./meta-scope";

export interface HashtagQuota { used: number; limit: number; remaining: number; nextFreeAt: string | null }
export interface HashtagMedia { id: string; caption: string | null; mediaType: string | null; permalink: string | null; timestamp: string | null; likes: number | null; comments: number | null }
export interface HashtagInsights { hoursUtc: number[]; relatedTags: Array<{ tag: string; posts: number }>; mediaTypes: Array<{ type: string; posts: number }>; averageLikes: number | null; averageComments: number | null }
export interface HashtagResult { hashtag: string; top: HashtagMedia[]; recent: HashtagMedia[]; insights: HashtagInsights; fetchedAt: string; cached: boolean; quota: HashtagQuota }
export interface HashtagOverview { account: string; quota: HashtagQuota; recent: Array<{ hashtag: string; searchedAt: string; fetchedAt: string | null }> }
export interface HashtagSummary { themes: string[]; tips: string[]; captionIdeas: string[]; tokensConsumed: number }

/** Hashtag research of one Instagram account; always sends the selected client (the backend requires it). */
export function hashtagsApi(companyId: string, clientId: string, accountId: string) {
  const path = `/integrations/meta-social/instagram/${encodeURIComponent(accountId)}/hashtags`;
  const headers = () => ({ ...metaClientHeaders(companyId), "x-client-id": clientId });
  return {
    overview: (signal?: AbortSignal) => apiClient.request<HashtagOverview>({ method: "GET", path, headers: headers(), signal }),
    search: (q: string, refresh = false) => apiClient.request<HashtagResult>({ method: "GET", path: `${path}/search`, headers: headers(), query: { q, refresh: refresh ? "true" : undefined } }),
    summary: (hashtag: string) => apiClient.request<HashtagSummary>({ method: "POST", path: `${path}/summary`, headers: headers(), body: { hashtag } }),
  };
}
