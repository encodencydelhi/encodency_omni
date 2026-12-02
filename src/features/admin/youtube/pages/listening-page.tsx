"use client";

import { useState } from "react";
import { ExternalLink, Loader2, MessageSquarePlus, Radar, RefreshCcw, Search, Send } from "lucide-react";
import { toast } from "sonner";
import { apiClient } from "@/lib/api/client";
import { companyScopeHeaders } from "@/lib/api/company-scope";
import { ApiError } from "@/types/api";
import { useYouTubeScope } from "../data/hooks";

type Kind = "lead" | "opportunity" | "competitor" | "news" | "irrelevant";
interface ListeningVideo {
  videoId: string; title: string; description: string; channelTitle: string | null; publishedAt: string | null; thumbnail: string | null;
  views: number | null; comments: number | null; commentsDisabled: boolean; url: string;
  judgement: { relevance: number; kind: Kind; why: string; comment: string | null } | null;
}
interface ListeningResult { query: string; days: number; order: string; searchedAt: string; videos: ListeningVideo[]; aiError: string | null; tokensConsumed: number; cached: boolean; searchesLeft: number }

const KIND: Record<Kind, { label: string; style: string }> = {
  lead: { label: "Possible lead", style: "bg-emerald-50 text-emerald-700" },
  opportunity: { label: "Opportunity", style: "bg-blue-50 text-blue-700" },
  competitor: { label: "Competitor", style: "bg-amber-50 text-amber-700" },
  news: { label: "News", style: "bg-slate-100 text-slate-700" },
  irrelevant: { label: "Not relevant", style: "bg-slate-50 text-slate-400" },
};
const errorText = (cause: unknown, fallback: string) => (ApiError.isApiError(cause) ? cause.message : cause instanceof Error ? cause.message : fallback);
const compact = (n: number | null) => (n === null ? "–" : new Intl.NumberFormat("en-IN", { notation: "compact" }).format(n));

/**
 * YouTube listening: search public videos about a topic, let the AI (with the client's Brain) mark leads and
 * opportunities and draft a helpful comment, then post it as the client's channel after confirming.
 */
export function ListeningPage() {
  const scope = useYouTubeScope();
  const [q, setQ] = useState("");
  const [days, setDays] = useState("30");
  const [order, setOrder] = useState("relevance");
  const [showAll, setShowAll] = useState(false);
  const [result, setResult] = useState<ListeningResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [open, setOpen] = useState<string | null>(null);
  const [sending, setSending] = useState<string | null>(null);
  const [posted, setPosted] = useState<Record<string, string>>({});

  if (!scope) return <p className="p-6 text-[12.5px] text-slate-500">Select a client with a YouTube channel.</p>;
  const headers = companyScopeHeaders(scope.companyId, { "x-client-id": scope.clientId });

  const search = async (refresh = false) => {
    if (q.trim().length < 2) return toast.error("Type what to listen for, e.g. \"antim sanskar Ghaziabad\".");
    setBusy(true);
    try {
      const next = await apiClient.request<ListeningResult>({ method: "POST", path: "/integrations/youtube/listening/search", headers, body: { q: q.trim(), days: Number(days), order, refresh } });
      setResult(next);
      setDrafts(Object.fromEntries(next.videos.filter((v) => v.judgement?.comment).map((v) => [v.videoId, v.judgement!.comment!])));
      if (next.aiError) toast.warning("Videos found, but the AI could not rate them", { description: next.aiError });
    } catch (cause) {
      toast.error("Search failed", { description: errorText(cause, "Try again.") });
    } finally {
      setBusy(false);
    }
  };
  const post = async (video: ListeningVideo) => {
    const text = (drafts[video.videoId] ?? "").trim();
    if (!text) return;
    if (!window.confirm(`Post this comment publicly as your channel on "${video.title}"?`)) return;
    setSending(video.videoId);
    try {
      const res = await apiClient.request<{ commentId: string | null; url: string }>({ method: "POST", path: "/integrations/youtube/listening/comment", headers, body: { videoId: video.videoId, text } });
      setPosted((prev) => ({ ...prev, [video.videoId]: res.url }));
      setOpen(null);
      toast.success("Comment posted");
    } catch (cause) {
      toast.error("Comment failed", { description: errorText(cause, "Try again.") });
    } finally {
      setSending(null);
    }
  };

  const videos = (result?.videos ?? []).filter((v) => showAll || !v.judgement || v.judgement.kind !== "irrelevant");
  const hidden = (result?.videos.length ?? 0) - videos.length;

  return (
    <div className="space-y-4">
      <section className="rounded-sm border border-[#E4E9F0] bg-white p-4">
        <div className="mb-3 flex items-start gap-2">
          <Radar className="mt-0.5 size-4 text-[#C4302B]" />
          <div>
            <h2 className="text-[14px] font-semibold text-[#0F1B3D]">Listening</h2>
            <p className="text-[12px] text-[#6B7890]">Find public YouTube videos about your topic. AI marks possible leads and opportunities, using this client&apos;s AI Brain, and drafts a helpful comment you can post as your channel.</p>
          </div>
        </div>
        <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); void search(); }}>
          <div className="relative min-w-[240px] flex-1">
            <Search className="absolute left-2.5 top-2.5 size-3.5 text-[#98A2B3]" />
            <input value={q} onChange={(e) => setQ(e.target.value)} maxLength={120} placeholder="e.g. antim sanskar Ghaziabad, funeral services Delhi" className="h-9 w-full rounded-sm border border-[#D7DEE8] pl-8 pr-3 text-[12.5px] focus:border-[#C4302B] focus:outline-none" />
          </div>
          <select value={days} onChange={(e) => setDays(e.target.value)} className="h-9 rounded-sm border border-[#D7DEE8] px-2 text-[12px]" aria-label="Published within">
            <option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="365">Last year</option>
          </select>
          <select value={order} onChange={(e) => setOrder(e.target.value)} className="h-9 rounded-sm border border-[#D7DEE8] px-2 text-[12px]" aria-label="Order">
            <option value="relevance">Most relevant</option><option value="date">Newest</option>
          </select>
          <button type="submit" disabled={busy} className="inline-flex h-9 items-center gap-1.5 rounded-sm bg-[#C4302B] px-4 text-[12px] font-semibold text-white hover:bg-[#A82824] disabled:opacity-60">
            {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Search className="size-3.5" />} Listen
          </button>
        </form>
        {result && (
          <p className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-[#6B7890]">
            {result.videos.length} videos for “{result.query}” · {result.cached ? "saved results (no quota used)" : "fresh search"} · {result.searchesLeft} new searches left today
            {result.tokensConsumed > 0 && ` · AI used ${result.tokensConsumed.toLocaleString("en-IN")} credits`}
            <button type="button" onClick={() => void search(true)} disabled={busy} className="inline-flex items-center gap-1 font-semibold text-[#C4302B] hover:underline disabled:opacity-50"><RefreshCcw className="size-3" /> Search again</button>
          </p>
        )}
      </section>

      {result && (
        <section className="rounded-sm border border-[#E4E9F0] bg-white">
          {videos.length === 0 ? (
            <p className="px-4 py-10 text-center text-[12.5px] text-[#6B7890]">No relevant videos. Try other words, a longer period, or show the ones the AI marked not relevant.</p>
          ) : (
            <ul className="divide-y divide-[#EEF1F5]">
              {videos.map((video) => {
                const j = video.judgement;
                return (
                  <li key={video.videoId} className="flex gap-3 p-3">
                    {video.thumbnail ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={video.thumbnail} alt="" className="aspect-video w-40 shrink-0 rounded-sm object-cover" />
                    ) : <span className="aspect-video w-40 shrink-0 rounded-sm bg-[#EEF1F5]" />}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {j && <span className={`rounded px-1.5 py-0.5 text-[10.5px] font-semibold ${KIND[j.kind].style}`}>{KIND[j.kind].label}</span>}
                        {j && <span className="text-[10.5px] font-semibold text-[#3C4A66]">{j.relevance}% relevant</span>}
                      </div>
                      <a href={video.url} target="_blank" rel="noreferrer" className="mt-0.5 line-clamp-2 text-[13px] font-semibold text-[#0F1B3D] hover:underline">{video.title}</a>
                      <p className="text-[11px] text-[#6B7890]">{video.channelTitle ?? "Unknown channel"} · {video.publishedAt ? new Date(video.publishedAt).toLocaleDateString("en-IN") : ""} · {compact(video.views)} views · {video.commentsDisabled ? "comments off" : `${compact(video.comments)} comments`}</p>
                      {j?.why && <p className="mt-1 text-[11.5px] text-[#3C4A66]">{j.why}</p>}
                      <div className="mt-1.5 flex items-center gap-3 text-[11px]">
                        <a href={video.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-[#C4302B] hover:underline">Open <ExternalLink className="size-3" /></a>
                        {posted[video.videoId] ? (
                          <a href={posted[video.videoId]} target="_blank" rel="noreferrer" className="font-semibold text-emerald-600 hover:underline">Commented ✓ view</a>
                        ) : !video.commentsDisabled && (
                          <button type="button" onClick={() => setOpen(open === video.videoId ? null : video.videoId)} className="inline-flex items-center gap-1 font-semibold text-[#3C4A66] hover:underline"><MessageSquarePlus className="size-3" /> {open === video.videoId ? "Close" : j?.comment ? "Review AI comment" : "Write a comment"}</button>
                        )}
                      </div>
                      {open === video.videoId && (
                        <div className="mt-2 space-y-1.5">
                          <textarea rows={3} maxLength={2000} value={drafts[video.videoId] ?? ""} onChange={(e) => setDrafts((prev) => ({ ...prev, [video.videoId]: e.target.value }))} placeholder="A helpful comment from your channel" className="w-full resize-y rounded-sm border border-[#D7DEE8] px-2 py-1.5 text-[12px] focus:border-[#C4302B] focus:outline-none" />
                          <div className="flex items-center justify-between">
                            <span className="text-[10.5px] text-[#98A2B3]">Posts publicly as your channel. Be helpful, not salesy.</span>
                            <button type="button" onClick={() => void post(video)} disabled={sending !== null || !(drafts[video.videoId] ?? "").trim()} className="inline-flex h-7 items-center gap-1 rounded-sm bg-[#C4302B] px-3 text-[11px] font-semibold text-white disabled:opacity-50">
                              {sending === video.videoId ? <Loader2 className="size-3 animate-spin" /> : <Send className="size-3" />} Post comment
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {hidden > 0 && <button type="button" onClick={() => setShowAll((v) => !v)} className="w-full border-t border-[#EEF1F5] py-2 text-[11.5px] font-semibold text-[#6B7890] hover:bg-[#F8FAFC]">{showAll ? "Hide" : "Show"} {hidden} not relevant</button>}
        </section>
      )}
    </div>
  );
}
