"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2, RefreshCcw, Send, Sparkles, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { useTenancyContext } from "@/lib/api/tenancy-context";
import { messagingApi, type Conversation, type MessageThread, type MessagingApi, type MessagingList, type MessagingSubscription } from "../live/meta-messaging-api";
import type { SocialPlatform } from "../live/meta-social-api";
import { customerTime, safeAttachmentUrl, windowLabel } from "./messages-format";

const button = "inline-flex items-center justify-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50";
const primaryButton = "inline-flex items-center justify-center gap-1 rounded border border-blue-600 bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:border-slate-300 disabled:bg-slate-300 disabled:text-white";
const messageOf = (error: unknown) => error instanceof Error ? error.message : "Meta could not complete this request.";

export function MessagesInbox({ platform, accountId }: { platform: SocialPlatform; accountId: string }) {
  const { companyId, clientId } = useTenancyContext();
  if (!companyId || !clientId) return <p className="p-4 text-sm text-slate-500">Choose a client to see messages for its linked account.</p>;
  return <Inbox key={`${companyId}:${clientId}:${platform}:${accountId}`} companyId={companyId} clientId={clientId} platform={platform} accountId={accountId} />;
}

function Inbox({ companyId, clientId, platform, accountId }: { companyId: string; clientId: string; platform: SocialPlatform; accountId: string }) {
  const api = useMemo(() => messagingApi(companyId, clientId, platform, accountId), [companyId, clientId, platform, accountId]);
  const [data, setData] = useState<MessagingList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("open");
  const [mine, setMine] = useState(false);
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  const synced = useRef(false);
  const pendingSync = useRef<AbortController | null>(null);

  useEffect(() => () => pendingSync.current?.abort(), []);
  const load = useCallback(async (signal: AbortSignal) => {
    try {
      const next = await api.list(status, mine, offset, signal);
      if (signal.aborted) return;
      setData(next); setError(null);
      setSelected(id => next.conversations.some(c => c.id === id) ? id : next.conversations[0]?.id || "");
    } catch (e) { if (!signal.aborted) { setError(messageOf(e)); setData(null); } }
  }, [api, status, mine, offset]);
  useEffect(() => {
    const polling = new AbortController();
    queueMicrotask(() => { if (!polling.signal.aborted) void load(polling.signal); });
    const timer = setInterval(() => void load(polling.signal), 10000);
    return () => { polling.abort(); clearInterval(timer); };
  }, [load, refresh]);

  const sync = useCallback(async (after?: string) => {
    const controller = new AbortController();
    pendingSync.current?.abort();
    pendingSync.current = controller;
    setSyncing(true);
    try {
      const result = await api.sync(after, controller.signal);
      if (controller.signal.aborted) return;
      setNextCursor(result.nextCursor);
      setRefresh(r => r + 1);
    } catch (e) { if (!controller.signal.aborted) setError(messageOf(e)); }
    finally { if (!controller.signal.aborted) setSyncing(false); }
  }, [api]);
  useEffect(() => {
    // Opening the tab is the user's initial sync action. Polling only reads local storage.
    if (data?.permissions.canRead && data.abilities.canSync && !synced.current) { synced.current = true; void sync(); }
  }, [data, sync]);

  return <div className="text-slate-700">
    <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-3">
      <label className="text-xs">Status <select aria-label="Conversation status" value={status} onChange={e => { setStatus(e.target.value); setOffset(0); }} className="ml-1 rounded border border-slate-200 p-1.5"><option value="open">Open</option><option value="closed">Closed</option><option value="">All</option></select></label>
      <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={mine} onChange={e => { setMine(e.target.checked); setOffset(0); }} />Assigned to me</label>
      <span className="ml-auto text-[11px] text-slate-500">Updates every 10 seconds</span>
      {data?.abilities.canSync && data.permissions.canRead && <button type="button" className={button} disabled={syncing} onClick={() => void sync()}><RefreshCcw className={`size-3 ${syncing ? "animate-spin" : ""}`} />Sync</button>}
      {nextCursor && <button type="button" className={button} disabled={syncing} onClick={() => void sync(nextCursor)}>Sync next page</button>}
    </div>
    {error && <div role="alert" className="border-b border-red-200 bg-red-50 p-3 text-xs text-red-800">{error}<button type="button" className="ml-2 underline" onClick={() => setRefresh(r => r + 1)}>Retry</button></div>}
    {data?.abilities.canAssign && <RealtimeMessages api={api} />}
    {!data && !error && <p role="status" className="p-4 text-xs">Loading messages…</p>}
    {data && !data.permissions.canRead && <p className="bg-amber-50 p-3 text-xs text-amber-900">Reconnect Meta and allow {data.permissions.missing.join(", ")} to read and reply to messages.</p>}
    {data?.permissions.canRead && <>
      {data.profileMissing.length > 0 && <p className="border-b border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">For customer locale and local time, reconnect Meta and allow {data.profileMissing.join(", ")}. Meta may still withhold these optional fields for some customers.</p>}
      {!data.conversations.length && <p className="border-b border-sky-200 bg-sky-50 p-3 text-xs text-sky-900">No conversations match this view. Until App Review grants Advanced Access, Meta only returns messages from people with a role on the Meta app. Other members see only conversations assigned to them.{!data.abilities.canSync && " Ask an Owner or Admin to sync the account."}</p>}
      <div className="grid min-h-96 md:grid-cols-[280px_1fr]">
        <aside aria-label="Conversations" className="border-b border-slate-200 md:border-b-0 md:border-r">
          <div className="max-h-[550px] overflow-y-auto">{data.conversations.map(c => <button type="button" key={c.id} onClick={() => setSelected(c.id)} aria-pressed={selected === c.id} className={`block w-full border-b border-slate-100 p-3 text-left ${selected === c.id ? "bg-blue-50" : "hover:bg-slate-50"}`}>
            <span className="flex items-center gap-2 text-xs font-semibold">{c.unread && <span aria-label="Unread" className="size-2 rounded-full bg-blue-600" />}{c.participantName || c.participantId}</span>
            <span className="mt-1 block truncate text-xs text-slate-500">{c.messages?.[0]?.text || (c.messages?.[0]?.attachments.length ? "Attachment" : "No text")}</span>
            <span className="mt-1 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px]">{windowLabel(c.window)}</span>
            {c.status === "closed" && <span className="ml-1 text-[10px]">Resolved</span>}
            {c.assignedMember && <span className="mt-1 block text-[10px] text-slate-500">Assigned: {c.assignedMember.user.name || "Team member"}</span>}
          </button>)}</div>
          <div className="flex justify-between gap-1 p-2"><button type="button" className={button} disabled={offset === 0} onClick={() => setOffset(n => Math.max(0, n - 50))}>Previous</button><button type="button" className={button} disabled={!data.hasMore} onClick={() => setOffset(n => n + 50)}>Next</button></div>
        </aside>
        {selected ? <Thread key={selected} id={selected} api={api} data={data} onChange={() => setRefresh(r => r + 1)} /> : <p className="p-4 text-xs text-slate-500">Select a conversation.</p>}
      </div>
    </>}
  </div>;
}

function RealtimeMessages({ api }: { api: MessagingApi }) {
  const [state, setState] = useState<MessagingSubscription | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const load = () => api.subscription(controller.signal).then(next => { if (!controller.signal.aborted) { setState(next); setError(null); } }).catch(e => { if (!controller.signal.aborted) setError(messageOf(e)); });
    void load(); const timer = setInterval(() => void load(), 10000);
    return () => { controller.abort(); clearInterval(timer); };
  }, [api]);
  const enable = async () => {
    setBusy(true);
    try { setState(await api.enableSubscription()); setError(null); }
    catch (e) { setError(messageOf(e)); }
    finally { setBusy(false); }
  };
  return <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50 p-3 text-xs">
    <b>Real-time messages: {state?.state === 'on' ? 'On' : state?.state === 'off' ? 'Off' : state?.state === 'permission_required' ? 'Missing pages_manage_metadata' : 'Unavailable'}</b>
    {(error || state?.reason) && <span role="status" className="text-amber-800">{error || state?.reason}</span>}
    {state?.state !== 'on' && <button type="button" className={button} disabled={busy || !state || state.state === 'permission_required'} onClick={() => void enable()}>Turn on real-time messages</button>}
  </div>;
}

function Thread({ id, api, data, onChange }: { id: string; api: MessagingApi; data: MessagingList; onChange: () => void }) {
  const [thread, setThread] = useState<MessageThread | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [humanAgent, setHumanAgent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [members, setMembers] = useState<Array<{ id: string; name: string }>>([]);
  const [draft, setDraft] = useState<string | null>(null);
  const [leadId, setLeadId] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const alive = useRef(true);
  const viewed = useRef<string | null>(null);
  const loadedOlder = useRef(false);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const next = await api.thread(id, undefined, controller.signal);
        if (controller.signal.aborted) return;
        setNow(Date.now());
        setThread(current => {
          if (!current || !loadedOlder.current) return next;
          const merged = new Map([...current.messages, ...next.messages].map(m => [m.id, m]));
          return { ...next, nextBefore: current.nextBefore, messages: [...merged.values()].sort((a, b) => a.sentAt.localeCompare(b.sentAt) || a.id.localeCompare(b.id)) };
        }); setError(null);
        if (data.abilities.canDraft && next.conversation.lastInboundAt && viewed.current !== next.conversation.lastInboundAt) {
          viewed.current = next.conversation.lastInboundAt;
          await api.viewed(id);
        }
      } catch (e) { if (!controller.signal.aborted) { setError(messageOf(e)); setThread(null); } }
    };
    void load();
    const timer = setInterval(() => void load(), 10000);
    return () => { controller.abort(); clearInterval(timer); };
  }, [api, id, data.abilities.canDraft, refresh]);
  useEffect(() => {
    if (!data.abilities.canAssign) return;
    const controller = new AbortController();
    api.members(controller.signal).then(next => { if (!controller.signal.aborted) setMembers(next); }).catch(e => { if (!controller.signal.aborted) setError(messageOf(e)); });
    return () => controller.abort();
  }, [api, data.abilities.canAssign]);

  const run = async (task: () => Promise<unknown>) => {
    setBusy(true);
    try { await task(); if (alive.current) { setRefresh(n => n + 1); onChange(); } }
    catch (e) { if (alive.current) toast.error(messageOf(e)); }
    finally { if (alive.current) setBusy(false); }
  };
  if (error) return <p role="alert" className="p-3 text-xs text-red-700">{error} <button type="button" className="underline" onClick={() => setRefresh(n => n + 1)}>Retry</button></p>;
  if (!thread) return <p className="p-4 text-xs">Loading thread…</p>;
  const c: Conversation = thread.conversation;
  const time = customerTime(c.timezone, now);
  const expired = c.window.expiresAt !== null && Date.parse(c.window.expiresAt) <= now;
  const canSend = data.abilities.canSend && c.window.kind !== "closed" && !expired && (c.window.kind !== "human_agent" || humanAgent);
  return <section aria-label="Message thread" className="min-w-0">
    <header className="space-y-2 border-b border-slate-200 p-3">
      <div><h3 className="text-sm font-semibold">{c.participantName || c.participantId}</h3><p className="text-[11px] text-slate-500">{[c.locale ? `Locale: ${c.locale}` : null, time ? `Customer local time: ${time}` : null].filter(Boolean).join(" · ")}</p></div>
      {c.profileError && <p className="text-[11px] text-amber-700">Customer profile: {c.profileError}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-semibold">{windowLabel(c.window)}</span>
        {data.abilities.canAssign && <label className="text-xs">Assign <select aria-label="Assign conversation" className="rounded border border-slate-200 p-1" value={c.assignedMembershipId || ""} disabled={busy} onChange={e => void run(() => api.assign(id, e.target.value || null))}><option value="">Unassigned</option>{members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>}
        {data.abilities.canSync && <button type="button" className={button} disabled={busy} onClick={() => void run(() => api.status(id, c.status === "open" ? "closed" : "open"))}>{c.status === "open" ? "Close" : "Reopen"}</button>}
        {data.abilities.canSaveLead && <button type="button" className={button} disabled={busy || !!leadId} onClick={() => void run(async () => { const result = await api.lead(id); if (alive.current) { setLeadId(result.leadId); toast.success("Saved as a CRM lead."); } })}><UserPlus className="size-3" />{leadId ? "Saved in CRM" : "Save as lead"}</button>}
      </div>
    </header>
    <div className="max-h-[420px] min-h-48 space-y-2 overflow-y-auto p-3" aria-live="polite">
      {thread.nextBefore && <button type="button" className={button} disabled={busy} onClick={() => void run(async () => { const older = await api.thread(id, thread.nextBefore!); if (alive.current) { loadedOlder.current = true; setThread(current => current ? { ...current, messages: [...older.messages, ...current.messages], nextBefore: older.nextBefore } : current); } })}>Load older messages</button>}
      {thread.messages.map((m, index) => {
        const day = new Date(m.sentAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
        const previous = thread.messages[index - 1];
        return <div key={m.id}>{(!previous || new Date(previous.sentAt).toDateString() !== new Date(m.sentAt).toDateString()) && <p className="py-2 text-center text-[10px] text-slate-400">{day}</p>}
          <div className={`max-w-[88%] rounded-lg p-2.5 ${m.direction === "outbound" ? "ml-auto bg-blue-50" : "bg-slate-100"}`}>
            <p className="whitespace-pre-wrap break-words text-xs leading-5">{m.text}</p>
            {m.attachments.map((a, n) => { const url = safeAttachmentUrl(a.url); return <p key={n} className="text-xs">{url ? <a href={url} target="_blank" rel="noreferrer noopener" className="text-blue-700 underline">Open {a.type} attachment</a> : `${a.type} attachment (Meta did not share a URL)`}</p>; })}
            <p className="mt-1 text-right text-[9px] text-slate-500">{new Date(m.sentAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}{m.direction === "outbound" && ` · ${m.readAt ? "Read" : m.deliveredAt ? "Delivered" : "Sent"}`}{m.humanAgent && " · Human agent"}</p>
          </div></div>;
      })}
    </div>
    <div className="space-y-2 border-t border-slate-200 p-3">
      {c.window.kind === "closed" && <p className="text-xs text-amber-800">The 7-day reply window is closed. Wait for the customer to send a new message.</p>}
      {c.window.kind === "human_agent" && <label className="flex items-start gap-2 text-xs"><input type="checkbox" checked={humanAgent} onChange={e => setHumanAgent(e.target.checked)} />Reply as human agent — personal support only; no automated or promotional messages.</label>}
      {data.abilities.canDraft && <button type="button" className={button} disabled={busy} onClick={() => void run(async () => { const result = await api.suggest(id); if (alive.current) { setDraft(result.text); toast.info(`AI draft used ${result.tokensConsumed} tokens.`); } })}><Sparkles className="size-3" />AI draft</button>}
      {draft && <div className="rounded border border-blue-100 bg-blue-50 p-2 text-xs"><p className="whitespace-pre-wrap">{draft}</p><button type="button" className={`${button} mt-2`} onClick={() => { setText(draft); setDraft(null); }}>Use draft</button><p className="mt-1 text-[10px]">Review the draft. Only Send posts a reply.</p></div>}
      <textarea aria-label="Reply message" rows={3} maxLength={1000} value={text} onChange={e => setText(e.target.value)} disabled={!data.abilities.canSend || c.window.kind === "closed"} placeholder="Write a reply…" className="w-full rounded border border-slate-200 p-2 text-xs disabled:bg-slate-50" />
      <div className="flex items-center justify-between gap-2"><span className="text-[10px] text-slate-500">{text.length}/1,000 · Sends as {data.accountName}</span><button type="button" className={primaryButton} disabled={busy || !text.trim() || !canSend} onClick={() => void run(async () => { await api.send(id, text.trim(), c.window.kind === "human_agent" && humanAgent); if (alive.current) { setText(""); setHumanAgent(false); } })}>{busy ? <Loader2 className="size-3 animate-spin" /> : <Send className="size-3" />}Send</button></div>
    </div>
  </section>;
}
