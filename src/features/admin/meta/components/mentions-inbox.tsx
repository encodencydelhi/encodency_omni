"use client";

import { useCallback, useEffect, useState } from "react";
import { AtSign, CheckCircle2, ExternalLink, Loader2, RefreshCcw, Reply, Send, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useTenancyContext } from "@/lib/api/tenancy-context";
import { ApiError } from "@/types/api";
import { metaCommentsApi, type MentionAiSuggestion, type SocialMentions, type SocialPlatform } from "../live/meta-social-api";

const when = (value: string | null) => (value ? new Date(value).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "");
const errorText = (cause: unknown, fallback: string) => (ApiError.isApiError(cause) ? cause.message : cause instanceof Error ? cause.message : fallback);
const KIND_LABEL: Record<MentionAiSuggestion["kind"], string> = { praise: "Praise", question: "Question", complaint: "Complaint", partnership: "Partnership", news: "News / mention", lead: "Possible lead", spam: "Spam", other: "Other" };
const PRIORITY_STYLE: Record<MentionAiSuggestion["priority"], string> = { high: "bg-rose-50 text-rose-700", medium: "bg-amber-50 text-amber-700", low: "bg-slate-100 text-slate-600" };
const select = "h-7 rounded border border-slate-200 bg-white px-1 text-[11px]";

/**
 * Reply box for a post someone else made about the account (any platform): AI reads the post and suggests 3 replies
 * with what the post is about and how urgent it is; the person edits and confirms. Nothing is posted without "Post reply".
 */
export function MentionReplyBox({ maxLength, suggest, send, onSent }: {
  maxLength: number;
  suggest: (options: { tone: string; language: string; instruction?: string }) => Promise<MentionAiSuggestion>;
  send: (text: string) => Promise<void>;
  onSent: () => void;
}) {
  const [tone, setTone] = useState("Friendly");
  const [language, setLanguage] = useState("auto");
  const [instruction, setInstruction] = useState("");
  const [result, setResult] = useState<MentionAiSuggestion | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState<"ai" | "send" | null>(null);

  const ask = async () => {
    setBusy("ai");
    try {
      const next = await suggest({ tone, language, instruction: instruction.trim() || undefined });
      setResult(next);
      if (!draft.trim() && next.options[0]) setDraft(next.options[0].text);
    } catch (cause) {
      toast.error("AI suggestion failed", { description: errorText(cause, "Try again in a moment.") });
    } finally {
      setBusy(null);
    }
  };
  const post = async () => {
    const text = draft.trim();
    if (!text) return;
    if (!window.confirm("Post this reply publicly?")) return;
    setBusy("send");
    try {
      await send(text);
      toast.success("Reply posted");
      setDraft("");
      onSent();
    } catch (cause) {
      toast.error("Reply failed", { description: errorText(cause, "Try again.") });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mt-2 space-y-2 rounded-md border border-slate-200 bg-slate-50/60 p-2.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <button type="button" onClick={() => void ask()} disabled={busy !== null} className="inline-flex h-7 items-center gap-1 rounded bg-violet-600 px-2.5 text-[11px] font-semibold text-white hover:bg-violet-700 disabled:opacity-60">
          {busy === "ai" ? <Loader2 className="size-3 animate-spin" /> : <Sparkles className="size-3" />} {result ? "Suggest again" : "Suggest replies with AI"}
        </button>
        <select className={select} value={tone} onChange={(e) => setTone(e.target.value)} aria-label="Tone">{["Friendly", "Professional", "Warm", "Short", "Formal"].map((t) => <option key={t}>{t}</option>)}</select>
        <select className={select} value={language} onChange={(e) => setLanguage(e.target.value)} aria-label="Language">{[["auto", "Same as the post"], ["English", "English"], ["Hindi", "Hindi"], ["Hinglish", "Hinglish"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <input className="h-7 min-w-[160px] flex-1 rounded border border-slate-200 px-2 text-[11px]" placeholder="Optional note for AI, e.g. thank them for the event" maxLength={500} value={instruction} onChange={(e) => setInstruction(e.target.value)} />
      </div>
      {result && (
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
            <span className="rounded bg-blue-50 px-1.5 py-0.5 font-semibold text-blue-700">{KIND_LABEL[result.kind]}</span>
            <span className={`rounded px-1.5 py-0.5 font-semibold ${PRIORITY_STYLE[result.priority]}`}>{result.priority} priority</span>
            {result.insight?.wants && <span className="text-slate-600">{result.insight.wants}</span>}
          </div>
          {result.insight?.approach && <p className="text-[10.5px] text-slate-500">Suggested approach: {result.insight.approach}</p>}
          <div className="grid gap-1">
            {result.options.map((option) => (
              <button key={option.text} type="button" onClick={() => setDraft(option.text)} className={`rounded border px-2 py-1.5 text-left text-[11.5px] leading-5 ${draft === option.text ? "border-violet-400 bg-violet-50" : "border-slate-200 bg-white hover:border-slate-300"}`}>
                {option.text}
                {option.why && <span className="mt-0.5 block text-[10px] text-slate-500">{option.why}</span>}
              </button>
            ))}
          </div>
        </div>
      )}
      <textarea rows={3} maxLength={maxLength} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Write the reply, or pick an AI suggestion above" className="w-full resize-y rounded border border-slate-200 bg-white px-2 py-1.5 text-[12px] focus:border-blue-500 focus:outline-none" />
      <div className="flex items-center justify-between">
        <span className="text-[10px] text-slate-400">{draft.length}/{maxLength.toLocaleString("en-IN")}</span>
        <button type="button" onClick={() => void post()} disabled={!draft.trim() || busy !== null} className="inline-flex h-7 items-center gap-1 rounded bg-blue-600 px-3 text-[11px] font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
          {busy === "send" ? <Loader2 className="size-3 animate-spin" /> : <Send className="size-3" />} Post reply
        </button>
      </div>
    </div>
  );
}

/** Facebook posts that tag the Page and visitor posts on it, or Instagram posts the account is tagged in, with AI replies. */
export function MentionsInbox({ platform, accountId }: { platform: SocialPlatform; accountId: string }) {
  const { companyId } = useTenancyContext();
  const [data, setData] = useState<SocialMentions | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [replied, setReplied] = useState<Set<string>>(new Set());

  const load = useCallback(async (signal?: AbortSignal) => {
    if (!companyId) return;
    setLoading(true);
    try {
      setData(await metaCommentsApi.mentions(companyId, platform, accountId, signal));
      setError(null);
    } catch (cause) {
      if (!signal?.aborted) setError(errorText(cause, "Could not load mentions."));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [companyId, platform, accountId]);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => { if (!controller.signal.aborted) return load(controller.signal); });
    return () => controller.abort();
  }, [load]);

  if (!companyId) return null;
  const where = platform === "facebook" ? "tagged the Page or posted on it" : "tagged the account";
  return (
    <section className="rounded-lg border border-slate-200 bg-white">
      <header className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5">
        <div>
          <h3 className="text-[13px] font-semibold text-slate-900">Mentions and tags</h3>
          <p className="text-[11px] text-slate-500">Posts by other people that {where}. Reply as the account with AI help.</p>
        </div>
        <button type="button" onClick={() => void load()} disabled={loading} className="inline-flex h-7 items-center gap-1 rounded border border-slate-200 px-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
          <RefreshCcw className={`size-3 ${loading ? "animate-spin" : ""}`} /> Refresh
        </button>
      </header>
      {error && !data ? (
        <p className="px-4 py-6 text-center text-[12px] text-rose-600">{error}</p>
      ) : !data ? (
        <p className="flex items-center justify-center gap-2 px-4 py-8 text-[12px] text-slate-500"><Loader2 className="size-4 animate-spin" /> Loading mentions…</p>
      ) : (
        <>
          {!data.permissions.canWrite && <p className="border-b border-amber-100 bg-amber-50 px-4 py-2 text-[11px] text-amber-800">Reconnect Meta and allow {data.permissions.missing.join(", ") || "comment permissions"} to reply.</p>}
          {!data.items.length ? (
            <div className="px-4 py-10 text-center text-[12px] text-slate-500">
              <AtSign className="mx-auto mb-2 size-5 text-slate-300" />
              Nobody has {where} recently.
              {platform === "instagram" && <p className="mt-1 text-[10.5px]">Instagram only shares posts where the account is tagged in the photo; plain @mentions in captions are not available to apps without webhooks.</p>}
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.items.map((item) => {
                const done = item.replied || replied.has(item.id);
                return (
                  <li key={item.id} className="flex gap-3 px-4 py-3">
                    {item.mediaUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.mediaUrl} alt="" className="size-14 shrink-0 rounded object-cover" />
                    ) : (
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-blue-50 text-blue-600"><AtSign className="size-4" /></span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-[11.5px]">
                        <span className="font-semibold text-slate-900">{item.authorName ? (platform === "instagram" ? `@${item.authorName}` : item.authorName) : "Someone"}</span>{" "}
                        <span className="text-slate-500">{item.kind === "tag" ? `tagged ${data.accountName}` : `posted on ${data.accountName}`}</span> · <span className="text-[10.5px] text-slate-400">{when(item.at)}</span>
                        {done && <span className="ml-2 inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-emerald-600"><CheckCircle2 className="size-3" /> Replied</span>}
                      </p>
                      {item.text && <p className="mt-1 line-clamp-4 whitespace-pre-wrap text-[12px] leading-5 text-slate-700">{item.text}</p>}
                      <div className="mt-1.5 flex items-center gap-3 text-[10.5px]">
                        {item.likes !== null && <span className="text-slate-400">{item.likes} likes</span>}
                        {item.comments !== null && <span className="text-slate-400">{item.comments} comments</span>}
                        {item.permalink && <a href={item.permalink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 font-semibold text-blue-600 hover:underline">Open <ExternalLink className="size-3" /></a>}
                        <button type="button" onClick={() => setOpen(open === item.id ? null : item.id)} disabled={!data.permissions.canWrite} className="inline-flex items-center gap-0.5 font-semibold text-blue-600 hover:underline disabled:text-slate-400"><Reply className="size-3" /> {open === item.id ? "Close" : "Reply"}</button>
                      </div>
                      {open === item.id && (
                        <MentionReplyBox
                          maxLength={platform === "facebook" ? 8000 : 2200}
                          suggest={(options) => metaCommentsApi.mentionAi(companyId, platform, accountId, { mentionId: item.id, ...options })}
                          send={async (text) => { await metaCommentsApi.mentionReply(companyId, platform, accountId, { mentionId: item.id, text }); }}
                          onSent={() => { setReplied((prev) => new Set(prev).add(item.id)); setOpen(null); }}
                        />
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
