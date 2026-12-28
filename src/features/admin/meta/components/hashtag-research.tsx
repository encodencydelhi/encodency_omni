"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, Hash, Heart, Loader2, MessageCircle, RefreshCw, Search, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils/cn";
import { useTenancyContext } from "@/lib/api/tenancy-context";
import { ApiError } from "@/types/api";
import { btn, btnPrimary, EmptyState } from "@/features/admin/meta-ads/components/ui";
import { hashtagsApi, type HashtagMedia, type HashtagResult, type HashtagSummary } from "../live/meta-hashtags-api";
import { InlineNotice, Pill, Section } from "../ui";

const errorText = (cause: unknown, fallback: string) => (ApiError.isApiError(cause) ? cause.message : cause instanceof Error ? cause.message : fallback);
const num = (value: number | null) => (value === null ? "Hidden" : value.toLocaleString("en-IN"));
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "—");
const KIND: Record<string, string> = { IMAGE: "Photo", VIDEO: "Video / Reel", CAROUSEL_ALBUM: "Carousel" };

/** Hour-of-day counts from UTC to the viewer's own clock. */
function localHours(hoursUtc: number[]) {
  const local = Array.from({ length: 24 }, () => 0);
  hoursUtc.forEach((count, hour) => { local[new Date(Date.UTC(2026, 0, 1, hour, 30)).getHours()]! += count; });
  return local;
}
const hourLabel = (hour: number) => `${hour % 12 || 12}${hour < 12 ? "am" : "pm"}`;

export function HashtagResearch({ accountId }: { accountId: string }) {
  const { companyId, clientId } = useTenancyContext();
  const qc = useQueryClient();
  const api = hashtagsApi(companyId, clientId, accountId);
  const key = ["meta-hashtags", companyId, clientId, accountId];
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<HashtagResult | null>(null);
  const [view, setView] = useState<"top" | "recent">("top");
  const [summary, setSummary] = useState<HashtagSummary | null>(null);
  const [blocked, setBlocked] = useState<string | null>(null);
  const overview = useQuery({ queryKey: key, enabled: Boolean(companyId && clientId), queryFn: ({ signal }) => api.overview(signal) });

  const search = useMutation({
    mutationFn: ({ tag, refresh }: { tag: string; refresh?: boolean }) => api.search(tag, refresh),
    onSuccess: (next) => { setResult(next); setSummary(null); setBlocked(null); setQuery(next.hashtag); void qc.invalidateQueries({ queryKey: key }); },
    onError: (cause) => {
      if (ApiError.isApiError(cause) && (cause.reason === "public_content_access_required" || cause.reason === "hashtag_quota_reached")) setBlocked(cause.message);
      else toast.error("Hashtag search failed", { description: errorText(cause, "Try again.") });
    },
  });
  const ai = useMutation({
    mutationFn: (tag: string) => api.summary(tag),
    onSuccess: setSummary,
    onError: (cause) => toast.error("AI summary failed", { description: errorText(cause, "Try again in a moment.") }),
  });
  const run = (tag: string, refresh = false) => { if (tag.trim()) search.mutate({ tag: tag.trim(), refresh }); };
  const quota = result?.quota ?? overview.data?.quota;
  const posts = result ? (view === "top" ? result.top : result.recent) : [];

  return (
    <div className="space-y-2.5">
      <Section
        title={<span className="flex items-center gap-2"><Hash className="size-4 text-pink-600" />Hashtag research</span>}
        description="See what top and recent public posts with a hashtag look like before you use it. Numbers come from Instagram; nothing is estimated."
        action={quota && <Pill tone={quota.remaining <= 5 ? "amber" : "slate"}>{quota.used} of {quota.limit} hashtags this week</Pill>}
      >
        <form className="flex flex-wrap gap-2" onSubmit={(event) => { event.preventDefault(); run(query); }}>
          <div className="relative min-w-[220px] flex-1">
            <Hash className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="streetfood" maxLength={101} aria-label="Hashtag"
              className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 text-xs outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20" />
          </div>
          <button type="submit" className={btnPrimary} disabled={search.isPending || !query.trim()}>{search.isPending ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}Search</button>
        </form>
        <p className="mt-2 text-[11px] text-slate-500">
          Meta allows each Instagram account {quota?.limit ?? 30} different hashtags in any 7 days. Searching a hashtag again within the week is free, and results are reused for 6 hours.
          {quota?.nextFreeAt && <> All used: the next slot frees on {when(quota.nextFreeAt)}.</>}
        </p>
        {overview.data && overview.data.recent.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-600">This week:</span>
            {overview.data.recent.map((item) => (
              <button key={item.hashtag} type="button" onClick={() => run(item.hashtag)} className={cn("rounded-full border px-2.5 py-0.5 text-[11px] font-medium", result?.hashtag === item.hashtag ? "border-pink-300 bg-pink-50 text-pink-700" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50")}>#{item.hashtag}</button>
            ))}
          </div>
        )}
        {overview.isError && <div className="mt-3"><InlineNotice tone="red" title="Hashtag research could not be loaded">{errorText(overview.error, "Try again.")}</InlineNotice></div>}
        {blocked && <div className="mt-3"><InlineNotice tone="amber" title="Instagram did not run this search">{blocked}</InlineNotice></div>}
      </Section>

      {!result && !search.isPending && !blocked && <div className="rounded-lg border border-slate-200 bg-white"><EmptyState icon={Hash} title="Search a hashtag" description="Type a hashtag your customers might follow, for example the name of your city, product or event." compact /></div>}

      {result && (
        <>
          <Section
            title={`#${result.hashtag}`}
            description={`${result.cached ? "Saved result" : "Read from Instagram"} · ${when(result.fetchedAt)}`}
            action={<>
              <button type="button" className={btn} disabled={search.isPending} onClick={() => run(result.hashtag, true)}><RefreshCw className={cn("size-3.5", search.isPending && "animate-spin")} />Refresh</button>
              <button type="button" className={btn} disabled={ai.isPending} onClick={() => ai.mutate(result.hashtag)}>{ai.isPending ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5 text-violet-600" />}AI summary</button>
            </>}
          >
            <Insights result={result} />
          </Section>
          {summary && <SummaryPanel summary={summary} />}
          <Section
            title="Posts"
            description="Public posts Instagram returns for this hashtag. Like counts are hidden when the owner hides them."
            action={<div className="flex rounded-lg border border-slate-200 p-0.5">
              {(["top", "recent"] as const).map((id) => (
                <button key={id} type="button" onClick={() => setView(id)} className={cn("rounded-md px-3 py-1 text-[11px] font-semibold", view === id ? "bg-pink-600 text-white" : "text-slate-600 hover:bg-slate-50")}>
                  {id === "top" ? `Top (${result.top.length})` : `Recent (${result.recent.length})`}
                </button>
              ))}
            </div>}
          >
            {posts.length ? <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{posts.map((post) => <PostCard key={post.id} post={post} />)}</div>
              : <p className="text-xs text-slate-500">Instagram returned no {view} posts for this hashtag.</p>}
          </Section>
        </>
      )}
    </div>
  );
}

function Insights({ result }: { result: HashtagResult }) {
  const { insights } = result;
  const hours = localHours(insights.hoursUtc);
  const max = Math.max(1, ...hours);
  const total = result.top.length + result.recent.length;
  const busiest = hours.map((count, hour) => ({ count, hour })).filter((h) => h.count > 0).sort((a, b) => b.count - a.count).slice(0, 3);
  return (
    <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
      <div>
        <p className="mb-1 text-[11px] font-semibold text-slate-700">When these posts went up (your local time)</p>
        <div className="flex h-20 items-end gap-0.5" role="img" aria-label="Posts by hour of day">
          {hours.map((count, hour) => <div key={hour} title={`${hourLabel(hour)}: ${count} post${count === 1 ? "" : "s"}`} className={cn("flex-1 rounded-t-sm", count ? "bg-pink-500" : "bg-slate-100")} style={{ height: `${Math.max(4, (count / max) * 100)}%` }} />)}
        </div>
        <div className="mt-1 flex justify-between text-[10px] text-slate-400"><span>12am</span><span>6am</span><span>12pm</span><span>6pm</span><span>11pm</span></div>
        <p className="mt-2 text-[11px] text-slate-600">{busiest.length ? <>Most posts in this sample: {busiest.map((h) => `${hourLabel(h.hour)} (${h.count})`).join(", ")}. Based on {total} posts only, so treat it as a hint.</> : "Instagram did not share post times."}</p>
      </div>
      <div className="space-y-3 text-xs">
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-lg border border-slate-200 p-2.5"><p className="text-[10.5px] text-slate-500">Average likes</p><p className="text-sm font-semibold text-slate-900">{num(insights.averageLikes)}</p></div>
          <div className="rounded-lg border border-slate-200 p-2.5"><p className="text-[10.5px] text-slate-500">Average comments</p><p className="text-sm font-semibold text-slate-900">{num(insights.averageComments)}</p></div>
        </div>
        {insights.mediaTypes.length > 0 && <p className="text-[11px] text-slate-600">Formats: {insights.mediaTypes.map((m) => `${KIND[m.type] ?? m.type} ${m.posts}`).join(" · ")}</p>}
        {insights.relatedTags.length > 0 && (
          <div>
            <p className="mb-1 text-[11px] font-semibold text-slate-700">Used together with</p>
            <div className="flex flex-wrap gap-1">{insights.relatedTags.map((t) => <span key={t.tag} className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700">#{t.tag} <span className="text-slate-400">{t.posts}</span></span>)}</div>
          </div>
        )}
      </div>
    </div>
  );
}

function SummaryPanel({ summary }: { summary: HashtagSummary }) {
  const copy = (text: string) => { void navigator.clipboard?.writeText(text).then(() => toast.success("Caption copied")); };
  const list = (title: string, items: string[]) => items.length > 0 && (
    <div><p className="mb-1 text-[11px] font-semibold text-slate-700">{title}</p><ul className="list-disc space-y-0.5 pl-4 text-xs text-slate-700">{items.map((item) => <li key={item}>{item}</li>)}</ul></div>
  );
  return (
    <Section title={<span className="flex items-center gap-2"><Sparkles className="size-4 text-violet-600" />AI summary</span>} description="Written by AI from the captions above. It does not add numbers; check before you use it.">
      <div className="grid gap-4 md:grid-cols-2">
        {list("What these posts are about", summary.themes)}
        {list("Tips", summary.tips)}
      </div>
      {summary.captionIdeas.length > 0 && (
        <div className="mt-3 space-y-1.5">
          <p className="text-[11px] font-semibold text-slate-700">Caption ideas</p>
          {summary.captionIdeas.map((idea) => (
            <div key={idea} className="flex items-start justify-between gap-2 rounded-lg border border-violet-200 bg-violet-50/60 p-2.5 text-xs text-slate-800">
              <span className="whitespace-pre-wrap">{idea}</span>
              <button type="button" className={cn(btn, "py-1")} onClick={() => copy(idea)}>Copy</button>
            </div>
          ))}
        </div>
      )}
    </Section>
  );
}

function PostCard({ post }: { post: HashtagMedia }) {
  return (
    <div className="flex flex-col rounded-lg border border-slate-200 bg-white p-3 text-xs">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <Pill>{KIND[post.mediaType ?? ""] ?? "Post"}</Pill>
        <span className="text-[10.5px] text-slate-500">{when(post.timestamp)}</span>
      </div>
      <p className="line-clamp-4 flex-1 whitespace-pre-wrap text-slate-700">{post.caption ?? <span className="text-slate-400">No caption</span>}</p>
      <div className="mt-2 flex items-center justify-between">
        <span className="flex items-center gap-3 text-slate-600">
          <span className="inline-flex items-center gap-1"><Heart className="size-3.5" />{num(post.likes)}</span>
          <span className="inline-flex items-center gap-1"><MessageCircle className="size-3.5" />{num(post.comments)}</span>
        </span>
        {post.permalink && <a href={post.permalink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 font-semibold text-blue-600 hover:underline">Open<ArrowUpRight className="size-3" /></a>}
      </div>
    </div>
  );
}
