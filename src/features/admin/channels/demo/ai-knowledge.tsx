"use client";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { nativeWhatsAppApi, type AiGap, type KnowledgePack, type KnowledgePackInput, type KnowledgeTestResult } from "./native-api";
import { useCreationWorkspace } from "./creation-session";
import { useWorkspaceAccess } from "./workspace-access";
import type { Workspace } from "./mock-service";
import { Badge, DataTable, Empty, Field, Modal, Panel, control } from "./ui";

/** How the AI picked the pack, in plain words (from the backend's route signal). */
const SIGNAL_TEXT: Record<string, string> = {
  menu: "The customer picked it from the menu",
  entry: "The text of this event's link / QR code",
  keyword: "Words in the customer's message",
  sticky: "The topic this chat was already about",
  template: "A reply to this event's campaign template",
  tag: "The contact's tag",
  single: "This client has only one brand",
  none: "Could not tell, so the customer gets the menu",
  ambiguous: "The message matched more than one brand, so the customer gets the menu",
  person: "The customer asked for a person, so the chat goes to the team",
};
const errorText = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong. Try again.");
const emptyPack = (kind: "BRAND" | "EVENT", parentId: string | null = null): KnowledgePackInput => ({ name: "", kind, parentId, status: "DRAFT", keywords: [], entryCodes: [], templateNames: [], facts: "", faqs: [], doNotSay: "", handoffMembershipId: null, activeUntil: null });
const dateOnly = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-CA") : "");
const statusLabel = (p: KnowledgePack) => (p.status === "ARCHIVED" ? "Archived" : p.status === "DRAFT" ? "Draft (AI does not use it)" : p.expired ? "Ended (date passed)" : "Live");

/**
 * AI Knowledge: one pack per brand and per event / campaign. The WhatsApp AI picks the right pack for every chat, so
 * IHEX customers get IHEX answers and Bharat Organic customers get Bharat Organic answers, all on one number.
 */
export function AiKnowledge({ scope, data, onOpenChat }: { scope: string; data: Workspace; onOpenChat: (contactId: string) => void }) {
  const { envelope } = useCreationWorkspace(scope);
  const access = useWorkspaceAccess();
  const queryClient = useQueryClient();
  const packsQuery = useQuery({ queryKey: ["whatsapp-native", scope, "ai-packs"], queryFn: ({ signal }) => nativeWhatsAppApi.knowledgePacks(scope, signal) });
  const gapsQuery = useQuery({ queryKey: ["whatsapp-native", scope, "ai-gaps"], queryFn: ({ signal }) => nativeWhatsAppApi.aiGaps(scope, "OPEN", signal) });
  const packs = useMemo(() => packsQuery.data?.items ?? [], [packsQuery.data]);
  const brands = packs.filter(p => p.kind === "BRAND");
  const [editing, setEditing] = useState<{ id?: string; version?: number; value: KnowledgePackInput } | null>(null);
  const reload = () => { void queryClient.invalidateQueries({ queryKey: ["whatsapp-native", scope, "ai-packs"] }); void queryClient.invalidateQueries({ queryKey: ["whatsapp-native", scope, "ai-gaps"] }); };
  const phone = (envelope?.connection.displayPhone || data.settings.phone || "").replace(/\D/g, "");
  const canEdit = access.canEdit;

  if (packsQuery.isPending) return <div role="status" className="h-24 animate-pulse rounded-lg bg-slate-100" />;
  if (packsQuery.isError) return <p role="alert" className="rounded border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{errorText(packsQuery.error)}</p>;
  if (packsQuery.data && !packsQuery.data.ready) return <p role="status" className="rounded border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Knowledge packs need the latest database update. Ask the platform owner to run the migrations (npx prisma migrate deploy), then reload this page.</p>;

  const brandName = (id: string | null) => brands.find(b => b.id === id)?.name ?? "—";
  const ordered = [...brands.flatMap(b => [b, ...packs.filter(p => p.parentId === b.id)]), ...packs.filter(p => p.kind === "EVENT" && !brands.some(b => b.id === p.parentId))];

  return <div className="space-y-2">
    <Panel title="How The AI Knows What To Say">
      <div className="grid gap-3 text-xs text-slate-600 md:grid-cols-3">
        <p><strong className="text-slate-800">1. Client Brain</strong> (AI Brain page): true for everything: company, address, payment, timings.</p>
        <p><strong className="text-slate-800">2. Brand pack</strong>: one per brand, e.g. IHEX, Bharat Organic, The Yoga Shala Clinic: what the brand is, common questions.</p>
        <p><strong className="text-slate-800">3. Event pack</strong>: one per event or campaign, under its brand: dates, venue, prices, links, last dates. The most specific wins.</p>
      </div>
      <p className="mt-2 text-[11px] text-slate-500">For every chat the AI picks one pack from: the customer&apos;s menu choice, the event&apos;s link / QR text, words in the message, the chat&apos;s earlier topic, the campaign template they answer, and contact tags. If it cannot tell, it sends a short menu. Only <strong>Live</strong> packs are used; a pack stops on its &quot;Active until&quot; date. The AI never sends a number, date or link that is not written in the knowledge: such answers go to your team instead.</p>
    </Panel>

    <Panel title={`Knowledge Packs (${packs.length})`} actions={<div className="flex gap-2"><Button size="sm" variant="outline" disabled={!canEdit} onClick={() => setEditing({ value: emptyPack("BRAND") })}>New Brand</Button><Button size="sm" disabled={!canEdit} onClick={() => setEditing({ value: emptyPack("EVENT", brands[0]?.id ?? null) })}>New Event / Campaign</Button></div>}>
      {ordered.length ? <DataTable headers={["Pack", "Type", "Brand", "Status", "Words", "Questions", "Unanswered", ""]} rows={ordered.map(p => [
        <span key="n" className={p.kind === "EVENT" && p.parentId ? "pl-3" : "font-semibold"}>{p.name}</span>,
        p.kind === "BRAND" ? "Brand" : "Event",
        p.kind === "EVENT" ? brandName(p.parentId) : "—",
        <Badge key="s">{statusLabel(p)}</Badge>,
        <span key="k" className="text-[11px] text-slate-500">{p.keywords.slice(0, 4).join(", ")}{p.keywords.length > 4 ? "…" : ""}</span>,
        p.faqs.length,
        p.openGaps ? <span key="g" className="font-semibold text-amber-700">{p.openGaps}</span> : 0,
        <Button key="e" size="xs" variant="outline" onClick={() => setEditing({ id: p.id, version: p.version, value: { name: p.name, kind: p.kind, parentId: p.parentId, status: p.status, keywords: p.keywords, entryCodes: p.entryCodes, templateNames: p.templateNames, facts: p.facts, faqs: p.faqs, doNotSay: p.doNotSay, handoffMembershipId: p.handoffMembershipId, activeUntil: p.activeUntil } })}>{canEdit ? "Edit" : "View"}</Button>,
      ])} /> : <Empty text="No packs yet. Start with one Brand (e.g. IHEX), then add its events (e.g. IHEX F26 Delhi). Until then the AI answers from the Client Brain only." />}
    </Panel>

    <div className="grid gap-2 xl:grid-cols-2">
      <KnowledgeTest scope={scope} packs={packs} disabled={!canEdit} />
      <AiGaps scope={scope} gaps={gapsQuery.data?.items ?? []} loading={gapsQuery.isPending} packs={packs} canEdit={canEdit} onOpenChat={onOpenChat} onChanged={reload} />
    </div>

    {editing && <PackEditor scope={scope} data={data} phone={phone} packs={packs} members={packsQuery.data?.members ?? []} editing={editing} canEdit={canEdit} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
  </div>;
}

function PackEditor({ scope, data, phone, packs, members, editing, canEdit, onClose, onSaved }: { scope: string; data: Workspace; phone: string; packs: KnowledgePack[]; members: { id: string; name: string; role: string }[]; editing: { id?: string; version?: number; value: KnowledgePackInput }; canEdit: boolean; onClose: () => void; onSaved: () => void }) {
  const [draft, setDraft] = useState(editing.value);
  const [keywords, setKeywords] = useState(editing.value.keywords.join(", "));
  const [entryCodes, setEntryCodes] = useState(editing.value.entryCodes.join("\n"));
  const [saving, setSaving] = useState(false), [confirmDelete, setConfirmDelete] = useState(false), [error, setError] = useState("");
  const set = (patch: Partial<KnowledgePackInput>) => setDraft(value => ({ ...value, ...patch }));
  const brands = packs.filter(p => p.kind === "BRAND" && p.id !== editing.id);
  const approved = [...new Set(data.templates.filter(t => t.status === "Approved").map(t => t.name))].sort();
  const dirty = JSON.stringify({ ...draft, keywords, entryCodes }) !== JSON.stringify({ ...editing.value, keywords: editing.value.keywords.join(", "), entryCodes: editing.value.entryCodes.join("\n") });
  const input = (): KnowledgePackInput => ({ ...draft, keywords: keywords.split(",").map(k => k.trim()).filter(Boolean), entryCodes: entryCodes.split("\n").map(k => k.trim()).filter(Boolean), faqs: draft.faqs.filter(f => f.q.trim() || f.a.trim()) });
  const save = async () => {
    setSaving(true); setError("");
    try {
      if (editing.id) await nativeWhatsAppApi.updatePack(scope, editing.id, { ...input(), version: editing.version ?? 1 });
      else await nativeWhatsAppApi.createPack(scope, input());
      toast.success(draft.status === "ACTIVE" ? "Pack Saved. The AI Uses It From The Next Message." : "Pack Saved As " + (draft.status === "DRAFT" ? "Draft. Set It To Live When Ready." : "Archived."));
      onSaved();
    } catch (e) { setError(errorText(e)); } finally { setSaving(false); }
  };
  const remove = async () => { try { await nativeWhatsAppApi.removePack(scope, editing.id!); toast.success("Pack Deleted"); onSaved(); } catch (e) { toast.error(errorText(e)); } };
  const link = (text: string) => phone ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}` : "";

  return <Modal title={editing.id ? `Edit Pack · ${editing.value.name}` : draft.kind === "BRAND" ? "New Brand Pack" : "New Event / Campaign Pack"} open onClose={onClose} dirty={dirty}>
    <form className="space-y-3" onSubmit={e => { e.preventDefault(); void save(); }}>
      <fieldset disabled={!canEdit || saving} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Name (Customers See It In The Menu)"><Input required maxLength={80} value={draft.name} placeholder={draft.kind === "BRAND" ? "IHEX" : "IHEX F26 Delhi"} onChange={e => set({ name: e.target.value })} /></Field>
          <Field label="Type"><select className={control} value={draft.kind} onChange={e => set({ kind: e.target.value as "BRAND" | "EVENT", parentId: e.target.value === "BRAND" ? null : draft.parentId })}><option value="BRAND">Brand</option><option value="EVENT">Event / Campaign</option></select></Field>
          {draft.kind === "EVENT" && <Field label="Brand"><select className={control} value={draft.parentId ?? ""} onChange={e => set({ parentId: e.target.value || null })}><option value="">No brand (stand-alone)</option>{brands.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>}
          <Field label="Status"><select className={control} value={draft.status} onChange={e => set({ status: e.target.value as KnowledgePackInput["status"] })}><option value="DRAFT">Draft (AI does not use it)</option><option value="ACTIVE">Live (AI uses it)</option><option value="ARCHIVED">Archived</option></select></Field>
          <Field label="Active Until (Optional; The AI Stops Using It After This Day)"><Input type="date" value={dateOnly(draft.activeUntil)} onChange={e => set({ activeUntil: e.target.value ? new Date(`${e.target.value}T23:59:59`).toISOString() : null })} /></Field>
          <Field label="Send Handoffs To (Optional)"><select className={control} value={draft.handoffMembershipId ?? ""} onChange={e => set({ handoffMembershipId: e.target.value || null })}><option value="">Assigned member, else Owners / Admins</option>{members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></Field>
        </div>
        <Field label="Facts (Dates, Venue, Timings, Prices, Links, Last Dates, Contact Person)"><Textarea rows={6} maxLength={6000} value={draft.facts} placeholder={"Dates: 20-22 February 2026, 10 AM to 6 PM\nVenue: Hall 5, Pragati Maidan, New Delhi\nStall: 9 sq m shell scheme Rs 45,000 + GST\nRegister: https://example.com/register\nLast date for stall booking: 31 January 2026"} onChange={e => set({ facts: e.target.value })} /></Field>
        <p className="-mt-2 text-[10px] text-slate-500">Write numbers, dates and links exactly as they should be sent. The AI only repeats what is written here (or in the brand pack and Client Brain). {draft.facts.length.toLocaleString("en-IN")} / 6,000</p>
        <div className="space-y-2 rounded border border-slate-200 p-2">
          <div className="flex items-center justify-between"><p className="text-xs font-semibold text-slate-600">Questions And Answers ({draft.faqs.length} / 80)</p><Button type="button" size="xs" variant="outline" disabled={draft.faqs.length >= 80} onClick={() => set({ faqs: [...draft.faqs, { q: "", a: "" }] })}>Add Question</Button></div>
          {draft.faqs.map((faq, i) => <div key={i} className="grid gap-1 sm:grid-cols-[1fr_1.4fr_auto]"><Input aria-label={`Question ${i + 1}`} maxLength={300} placeholder="Parking hai?" value={faq.q} onChange={e => set({ faqs: draft.faqs.map((f, j) => j === i ? { ...f, q: e.target.value } : f) })} /><Input aria-label={`Answer ${i + 1}`} maxLength={1000} placeholder="Haan, Gate 5 par free parking hai." value={faq.a} onChange={e => set({ faqs: draft.faqs.map((f, j) => j === i ? { ...f, a: e.target.value } : f) })} /><Button type="button" size="xs" variant="ghost" aria-label={`Remove question ${i + 1}`} onClick={() => set({ faqs: draft.faqs.filter((_, j) => j !== i) })}>Remove</Button></div>)}
          {!draft.faqs.length && <p className="text-[11px] text-slate-500">Add the questions customers ask most. Answers from the &quot;AI could not answer&quot; list land here too.</p>}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Words That Mean This Pack (Comma Separated)"><Input value={keywords} placeholder={draft.kind === "BRAND" ? "ihex, horticulture" : "f26, delhi, stall"} onChange={e => setKeywords(e.target.value)} /></Field>
          <Field label="Never Say (Optional)"><Input maxLength={1500} value={draft.doNotSay} placeholder="No discounts. Do not talk about other events." onChange={e => set({ doNotSay: e.target.value })} /></Field>
        </div>
        <p className="-mt-2 text-[10px] text-slate-500">The pack name counts as one of its words. Keep words specific: a word that two brands share (like &quot;stall&quot;) is decided by the chat&apos;s earlier topic or the menu.</p>
        {draft.kind === "EVENT" && <>
          <Field label="Link / QR Code Texts (One Per Line)"><Textarea rows={2} value={entryCodes} placeholder="IHEX F26 info" onChange={e => setEntryCodes(e.target.value)} /></Field>
          {entryCodes.split("\n").map(t => t.trim()).filter(Boolean).slice(0, 3).map(text => <p key={text} className="-mt-2 break-all text-[11px] text-slate-600">{link(text) ? <>WhatsApp link for posters / QR: <a className="text-blue-700 underline" href={link(text)} target="_blank" rel="noopener noreferrer">{link(text)}</a> <Button type="button" size="xs" variant="ghost" onClick={() => { void navigator.clipboard.writeText(link(text)); toast.success("Link Copied"); }}>Copy</Button></> : "Connect the WhatsApp number to get the link."}</p>)}
          <Field label="Campaign Templates Of This Event (Replies To Them Use This Pack)">
            <div className="max-h-32 space-y-1 overflow-auto rounded border border-slate-200 p-2 text-xs font-normal">{approved.length ? approved.map(name => <label key={name} className="flex items-center gap-2"><input type="checkbox" checked={draft.templateNames.includes(name)} onChange={e => set({ templateNames: e.target.checked ? [...draft.templateNames, name] : draft.templateNames.filter(n => n !== name) })} />{name}</label>) : <span className="text-slate-500">No approved templates yet.</span>}</div>
          </Field>
        </>}
      </fieldset>
      {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
      <div className="flex flex-wrap justify-between gap-2">
        {editing.id && canEdit ? <Button type="button" variant="outline" className="text-rose-700" onClick={() => setConfirmDelete(true)}>Delete Pack</Button> : <span />}
        {canEdit && <Button type="submit" disabled={saving || !draft.name.trim()}>{saving ? "Saving…" : "Save Pack"}</Button>}
      </div>
    </form>
    <ConfirmDialog open={confirmDelete} onOpenChange={setConfirmDelete} title="Delete This Pack?" description="The AI stops using this knowledge at once. Chats that were about it will be asked again (menu). This cannot be undone; archiving keeps it instead." confirmLabel="Delete Pack" onConfirm={() => void remove()} />
  </Modal>;
}

function KnowledgeTest({ scope, packs, disabled }: { scope: string; packs: KnowledgePack[]; disabled: boolean }) {
  const [question, setQuestion] = useState(""), [packId, setPackId] = useState(""), [busy, setBusy] = useState(false);
  const [result, setResult] = useState<KnowledgeTestResult | null>(null), [error, setError] = useState("");
  const run = async () => { setBusy(true); setError(""); setResult(null); try { setResult(await nativeWhatsAppApi.testKnowledge(scope, { question, packId: packId || undefined })); } catch (e) { setError(errorText(e)); } finally { setBusy(false); } };
  return <Panel title="Test The AI (Nothing Is Sent)">
    <form className="space-y-2" onSubmit={e => { e.preventDefault(); void run(); }}>
      <Field label="Customer Question"><Textarea rows={2} maxLength={1000} value={question} placeholder="IHEX kab hai aur stall ka price kya hai?" onChange={e => setQuestion(e.target.value)} /></Field>
      <div className="flex flex-wrap items-end gap-2"><div className="min-w-48 flex-1"><Field label="Pack"><select className={control} value={packId} onChange={e => setPackId(e.target.value)}><option value="">Let the AI choose (like a real chat)</option>{packs.map(p => <option key={p.id} value={p.id}>{p.name}{p.status !== "ACTIVE" ? " (not live)" : ""}</option>)}</select></Field></div><Button type="submit" disabled={disabled || busy || !question.trim()}>{busy ? "Asking…" : "Ask"}</Button></div>
    </form>
    <p className="mt-1 text-[10px] text-slate-500">Uses AI credits like a real reply. Test drafts by choosing them in the list.</p>
    {error && <p role="alert" className="mt-2 text-sm text-rose-600">{error}</p>}
    {result && <div className="mt-3 space-y-2 rounded border border-slate-200 bg-slate-50 p-3 text-xs">
      <p><strong>Pack:</strong> {result.pack?.name ?? "None"} · <span className="text-slate-500">{SIGNAL_TEXT[result.signal] ?? result.signal}</span></p>
      {result.menu ? <><p className="font-semibold">The customer would get this menu:</p><p className="whitespace-pre-wrap rounded bg-white p-2">{result.menu}</p></> : result.decision && <>
        <p className="whitespace-pre-wrap rounded bg-white p-2 text-sm">{result.decision.text || "(no text)"}</p>
        <p>{result.wouldSend === false || result.decision.action === "handoff" ? <span className="font-semibold text-amber-700">Would go to the team{result.unsupported.length ? `: the answer had ${result.unsupported.join(", ")}, which is not in the knowledge` : result.decision.confidence === "low" ? ": the AI was not sure" : ""}.</span> : <span className="font-semibold text-emerald-700">Would be sent.</span>} {result.decision.confidence && <span className="text-slate-500">Confidence: {result.decision.confidence}.</span>}</p>
        {result.decision.needsInfo && <p className="text-slate-600">Missing in the knowledge: {result.decision.needsInfo}</p>}
      </>}
    </div>}
  </Panel>;
}

function AiGaps({ scope, gaps, loading, packs, canEdit, onOpenChat, onChanged }: { scope: string; gaps: AiGap[]; loading: boolean; packs: KnowledgePack[]; canEdit: boolean; onOpenChat: (contactId: string) => void; onChanged: () => void }) {
  const [answering, setAnswering] = useState<AiGap | null>(null), [packId, setPackId] = useState(""), [question, setQuestion] = useState(""), [answer, setAnswer] = useState(""), [busy, setBusy] = useState(false);
  const open = (gap: AiGap) => { setAnswering(gap); setPackId(gap.packId ?? packs[0]?.id ?? ""); setQuestion(gap.needsInfo || gap.question); setAnswer(""); };
  const resolve = async (gap: AiGap, action: "add" | "dismiss") => {
    setBusy(true);
    try { await nativeWhatsAppApi.resolveAiGap(scope, gap.id, action === "add" ? { action, packId, question, answer } : { action }); toast.success(action === "add" ? "Answer Added. The AI Uses It From The Next Message." : "Removed From The List"); setAnswering(null); onChanged(); }
    catch (e) { toast.error(errorText(e)); } finally { setBusy(false); }
  };
  return <Panel title={`AI Could Not Answer (${gaps.length})`}>
    <p className="mb-2 text-[11px] text-slate-500">Chats the AI handed to the team. Add the answer to a pack once, and the AI answers it next time.</p>
    {loading ? <div className="h-16 animate-pulse rounded bg-slate-100" /> : gaps.length ? <div className="max-h-[420px] space-y-2 overflow-auto">{gaps.map(gap => <div key={gap.id} className="rounded border border-slate-200 p-2 text-xs">
      <div className="flex flex-wrap items-baseline justify-between gap-2"><p className="font-semibold">{gap.contactName || "Customer"}{gap.packName && <span className="ml-1 rounded bg-slate-100 px-1 text-[10px] font-normal text-slate-600">{gap.packName}</span>}</p><span className="text-[10px] text-slate-400">{new Date(gap.createdAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span></div>
      <p className="mt-1">&quot;{gap.question}&quot;</p>
      {gap.needsInfo && <p className="mt-1 text-amber-800">Missing: {gap.needsInfo}</p>}
      {gap.summary && <p className="mt-1 text-slate-500">{gap.summary}</p>}
      <div className="mt-2 flex flex-wrap gap-1"><Button size="xs" variant="outline" onClick={() => onOpenChat(gap.contactId)}>Open Chat</Button>{canEdit && <Button size="xs" disabled={!packs.length} onClick={() => open(gap)}>Add Answer To Pack</Button>}{canEdit && <Button size="xs" variant="ghost" disabled={busy} onClick={() => void resolve(gap, "dismiss")}>Dismiss</Button>}</div>
    </div>)}</div> : <Empty text="Nothing waiting. Chats the AI hands to the team show up here." />}
    <Modal title="Add The Answer To A Pack" open={!!answering} onClose={() => setAnswering(null)} dirty={!!answer.trim()}>
      {answering && <form className="space-y-3" onSubmit={e => { e.preventDefault(); void resolve(answering, "add"); }}>
        <Field label="Pack"><select className={control} value={packId} onChange={e => setPackId(e.target.value)}>{packs.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
        <Field label="Question"><Input required maxLength={300} value={question} onChange={e => setQuestion(e.target.value)} /></Field>
        <Field label="Answer (Exactly As The AI Should Say It)"><Textarea required rows={3} maxLength={1000} value={answer} onChange={e => setAnswer(e.target.value)} /></Field>
        <Button type="submit" disabled={busy || !packId || !question.trim() || !answer.trim()}>Add Answer</Button>
      </form>}
    </Modal>
  </Panel>;
}
