"use client";

import { useEffect, useMemo, useState } from "react";
import { Brain, Loader2, Plus, Save, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useTenancyContext } from "@/lib/api/tenancy-context";
import { ApiError } from "@/types/api";
import { BRAIN_LIMITS, brainApi, type BrainProfile, type BrainResponse } from "./brain-api";

const input = "h-9 w-full rounded-lg border border-[#E2E8F0] px-3 text-[12px] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]/20";
const area = "w-full resize-y rounded-lg border border-[#E2E8F0] px-3 py-2 text-[12px] focus:border-[#2563EB] focus:outline-none";
const card = "rounded-xl border border-[#E2E8F0] bg-white p-4";
const errorText = (cause: unknown, fallback: string) => (ApiError.isApiError(cause) ? cause.message : cause instanceof Error ? cause.message : fallback);

function Field({ title, hint, count, max, children }: { title: string; hint?: string; count?: number; max?: number; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 flex items-center justify-between text-[11.5px] font-semibold text-[#334155]">
        {title}
        {max !== undefined && count !== undefined && <span className={`font-normal ${count > max ? "text-rose-600" : "text-[#94A3B8]"}`}>{count}/{max}</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-[10.5px] leading-4 text-[#94A3B8]">{hint}</span>}
    </label>
  );
}

function Lines({ title, hint, value, onChange, placeholder }: { title: string; hint: string; value: string[]; onChange: (next: string[]) => void; placeholder: string }) {
  return (
    <div>
      <p className="mb-1 text-[11.5px] font-semibold text-[#334155]">{title} <span className="font-normal text-[#94A3B8]">({value.length}/{BRAIN_LIMITS.rules})</span></p>
      <div className="space-y-1.5">
        {value.map((line, i) => (
          <div key={i} className="flex gap-1.5">
            <input className={input} value={line} maxLength={BRAIN_LIMITS.rule} placeholder={placeholder} onChange={(e) => onChange(value.map((v, j) => (j === i ? e.target.value : v)))} />
            <button type="button" aria-label="Remove" onClick={() => onChange(value.filter((_, j) => j !== i))} className="grid size-9 shrink-0 place-items-center rounded-lg border border-[#E2E8F0] text-[#94A3B8] hover:text-rose-600"><Trash2 className="size-3.5" /></button>
          </div>
        ))}
        {value.length < BRAIN_LIMITS.rules && <button type="button" onClick={() => onChange([...value, ""])} className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#2563EB]"><Plus className="size-3.5" /> Add line</button>}
      </div>
      <p className="mt-1 text-[10.5px] text-[#94A3B8]">{hint}</p>
    </div>
  );
}

/**
 * Client Brain: the selected client's verified facts. Every AI feature (comment and review replies, posts, mentions,
 * WhatsApp, automation AI) reads them, so answers use real services, prices and tone and never invent them.
 */
export function BrainPage() {
  const { companyId, clientId } = useTenancyContext();
  const [data, setData] = useState<BrainResponse | null>(null);
  const [profile, setProfile] = useState<BrainProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"save" | "draft" | null>(null);
  const [draftNote, setDraftNote] = useState<string | null>(null);

  useEffect(() => {
    if (!companyId || !clientId) return;
    const controller = new AbortController();
    setData(null);
    setProfile(null);
    brainApi.get(companyId, clientId, controller.signal)
      .then((next) => { setData(next); setProfile(next.profile); setError(null); })
      .catch((cause: unknown) => { if (!controller.signal.aborted) setError(errorText(cause, "Could not load the Brain.")); });
    return () => controller.abort();
  }, [companyId, clientId]);

  const dirty = useMemo(() => Boolean(data && profile && JSON.stringify(profile) !== JSON.stringify(data.profile)), [data, profile]);
  if (!companyId || !clientId) return <p className="p-6 text-[12.5px] text-[#64748B]">Select a client first.</p>;
  if (error) return <p className="p-6 text-[12.5px] text-rose-600">{error}</p>;
  if (!data || !profile) return <p className="flex items-center gap-2 p-6 text-[12.5px] text-[#64748B]"><Loader2 className="size-4 animate-spin" /> Loading the Brain…</p>;

  const set = <K extends keyof BrainProfile>(key: K, value: BrainProfile[K]) => setProfile((prev) => (prev ? { ...prev, [key]: value } : prev));
  const setContact = (key: keyof BrainProfile["contact"], value: string) => setProfile((prev) => (prev ? { ...prev, contact: { ...prev.contact, [key]: value } } : prev));

  const save = async () => {
    setBusy("save");
    try {
      const next = await brainApi.save(companyId, clientId, profile);
      setData(next);
      setProfile(next.profile);
      setDraftNote(null);
      toast.success("Brain saved. Every AI feature for this client now uses it.");
    } catch (cause) {
      toast.error("Could not save", { description: errorText(cause, "Try again.") });
    } finally {
      setBusy(null);
    }
  };
  const draft = async () => {
    if (dirty && !window.confirm("Replace what you typed with the AI draft?")) return;
    setBusy("draft");
    try {
      const next = await brainApi.draft(companyId, clientId);
      setProfile(next.profile);
      setDraftNote(next.websiteRead ? "Draft made from the client's website. Check every fact, fix what is wrong, then press Save." : `${next.websiteNote ?? "The website could not be read."} The draft uses the client's details only. Check it, then Save.`);
    } catch (cause) {
      toast.error("AI draft failed", { description: errorText(cause, "Try again.") });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mx-auto max-w-[1100px] space-y-4 p-1">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-violet-50 text-violet-600"><Brain className="size-5" /></span>
          <div>
            <h1 className="text-[18px] font-semibold text-[#0F172A]">AI Brain · {data.client.name}</h1>
            <p className="text-[12px] text-[#64748B]">The facts every AI feature uses for this client: replies to comments, reviews and mentions, posts, WhatsApp and automations. AI never invents what is not written here.</p>
            {data.updatedAt && <p className="mt-0.5 text-[11px] text-[#94A3B8]">Last saved {new Date(data.updatedAt).toLocaleString("en-IN")}</p>}
          </div>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => void draft()} disabled={busy !== null} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-violet-200 bg-violet-50 px-3 text-[12px] font-semibold text-violet-700 hover:bg-violet-100 disabled:opacity-60">
            {busy === "draft" ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />} Fill with AI from website
          </button>
          <button type="button" onClick={() => void save()} disabled={busy !== null || !dirty || !data.ready} title={!data.ready ? "The server's database update for the Brain is pending" : undefined} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 text-[12px] font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50">
            {busy === "save" ? <Loader2 className="size-3.5 animate-spin" /> : <Save className="size-3.5" />} Save
          </button>
        </div>
      </header>

      {!data.ready && <p className="rounded-lg bg-amber-50 px-3 py-2 text-[12px] text-amber-800">The Brain cannot be saved yet: the server&apos;s database update (migration <b>20261130120000_client_brain</b>) has not been applied. AI features keep working without it.</p>}
      {draftNote && <p className="rounded-lg bg-violet-50 px-3 py-2 text-[12px] text-violet-800">{draftNote}</p>}
      {data.empty && !draftNote && <p className="rounded-lg bg-[#EFF6FF] px-3 py-2 text-[12px] text-[#1E40AF]">This client has no Brain yet. Press &quot;Fill with AI from website&quot; for a first draft, or type the facts yourself.</p>}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className={card}>
          <h2 className="mb-3 text-[13px] font-semibold text-[#0F172A]">About the business</h2>
          <div className="space-y-3">
            <Field title="About" count={profile.about.length} max={BRAIN_LIMITS.about} hint="What the business does, for whom, and what makes it different."><textarea rows={5} className={area} value={profile.about} onChange={(e) => set("about", e.target.value)} /></Field>
            <Field title="Who the customers are" count={profile.audience.length} max={BRAIN_LIMITS.audience}><input className={input} value={profile.audience} onChange={(e) => set("audience", e.target.value)} placeholder="e.g. Families in Delhi NCR and NRIs abroad" /></Field>
            <Field title="Opening hours" count={profile.hours.length} max={BRAIN_LIMITS.hours}><input className={input} value={profile.hours} onChange={(e) => set("hours", e.target.value)} placeholder="e.g. 24x7 helpline; office Mon-Sat 10am-7pm" /></Field>
            <Field title="Areas served" count={profile.serviceAreas.length} max={BRAIN_LIMITS.serviceAreas}><input className={input} value={profile.serviceAreas} onChange={(e) => set("serviceAreas", e.target.value)} placeholder="e.g. Ghaziabad, Noida, Delhi; UK repatriation" /></Field>
            <Field title="Current offers" count={profile.offers.length} max={BRAIN_LIMITS.offers} hint="Only offers that are really running now. Leave empty when there are none."><textarea rows={2} className={area} value={profile.offers} onChange={(e) => set("offers", e.target.value)} /></Field>
          </div>
        </section>

        <section className={card}>
          <h2 className="mb-3 text-[13px] font-semibold text-[#0F172A]">Contact (shared only when someone asks)</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field title="Phone"><input className={input} value={profile.contact.phone} maxLength={30} onChange={(e) => setContact("phone", e.target.value)} /></Field>
            <Field title="WhatsApp"><input className={input} value={profile.contact.whatsapp} maxLength={30} onChange={(e) => setContact("whatsapp", e.target.value)} /></Field>
            <Field title="Email"><input className={input} value={profile.contact.email} maxLength={120} onChange={(e) => setContact("email", e.target.value)} /></Field>
            <Field title="Website"><input className={input} value={profile.contact.website} maxLength={300} onChange={(e) => setContact("website", e.target.value)} placeholder="https://" /></Field>
            <div className="sm:col-span-2"><Field title="Address"><input className={input} value={profile.contact.address} maxLength={300} onChange={(e) => setContact("address", e.target.value)} /></Field></div>
          </div>
          <h2 className="mb-3 mt-5 text-[13px] font-semibold text-[#0F172A]">Voice</h2>
          <div className="space-y-3">
            <Field title="Tone" count={profile.tone.length} max={BRAIN_LIMITS.tone}><input className={input} value={profile.tone} onChange={(e) => set("tone", e.target.value)} placeholder="e.g. Warm, respectful, calm; simple words" /></Field>
            <div>
              <p className="mb-1 text-[11.5px] font-semibold text-[#334155]">Languages customers use</p>
              <div className="flex gap-3">{["English", "Hindi", "Hinglish"].map((lang) => <label key={lang} className="flex items-center gap-1.5 text-[12px] text-[#334155]"><input type="checkbox" checked={profile.languages.includes(lang)} onChange={(e) => set("languages", e.target.checked ? [...profile.languages, lang] : profile.languages.filter((l) => l !== lang))} />{lang}</label>)}</div>
            </div>
          </div>
        </section>
      </div>

      <section className={card}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[13px] font-semibold text-[#0F172A]">Services and prices <span className="font-normal text-[#94A3B8]">({profile.services.length}/{BRAIN_LIMITS.services})</span></h2>
          {profile.services.length < BRAIN_LIMITS.services && <button type="button" onClick={() => set("services", [...profile.services, { name: "", description: "", price: "" }])} className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#2563EB]"><Plus className="size-3.5" /> Add service</button>}
        </div>
        {profile.services.length === 0 && <p className="text-[12px] text-[#94A3B8]">No services yet.</p>}
        <div className="space-y-2">
          {profile.services.map((service, i) => {
            const update = (patch: Partial<typeof service>) => set("services", profile.services.map((s, j) => (j === i ? { ...s, ...patch } : s)));
            return (
              <div key={i} className="grid gap-2 sm:grid-cols-[1fr_1.6fr_160px_auto]">
                <input className={input} placeholder="Service name" maxLength={BRAIN_LIMITS.serviceName} value={service.name} onChange={(e) => update({ name: e.target.value })} />
                <input className={input} placeholder="Short description" maxLength={BRAIN_LIMITS.serviceDescription} value={service.description} onChange={(e) => update({ description: e.target.value })} />
                <input className={input} placeholder="Price, e.g. ₹2,500 onwards" maxLength={BRAIN_LIMITS.servicePrice} value={service.price} onChange={(e) => update({ price: e.target.value })} />
                <button type="button" aria-label="Remove service" onClick={() => set("services", profile.services.filter((_, j) => j !== i))} className="grid size-9 place-items-center rounded-lg border border-[#E2E8F0] text-[#94A3B8] hover:text-rose-600"><Trash2 className="size-3.5" /></button>
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-[10.5px] text-[#94A3B8]">AI quotes a price only when it is written here. Leave the price empty if it varies.</p>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className={card}><Lines title="Always say / do" hint="e.g. Offer the 24x7 helpline for urgent help. Sign off as Team Moksha Voyage." placeholder="One rule per line" value={profile.doSay} onChange={(v) => set("doSay", v)} /></section>
        <section className={card}><Lines title="Never say / do" hint="e.g. No jokes or emojis in condolence replies. Never promise same-day service abroad." placeholder="One rule per line" value={profile.dontSay} onChange={(v) => set("dontSay", v)} /></section>
      </div>

      <section className={card}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[13px] font-semibold text-[#0F172A]">Questions customers ask <span className="font-normal text-[#94A3B8]">({profile.faqs.length}/{BRAIN_LIMITS.faqs})</span></h2>
          {profile.faqs.length < BRAIN_LIMITS.faqs && <button type="button" onClick={() => set("faqs", [...profile.faqs, { q: "", a: "" }])} className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#2563EB]"><Plus className="size-3.5" /> Add question</button>}
        </div>
        {profile.faqs.length === 0 && <p className="text-[12px] text-[#94A3B8]">No questions yet. AI answers these the same way every time.</p>}
        <div className="space-y-2">
          {profile.faqs.map((faq, i) => {
            const update = (patch: Partial<typeof faq>) => set("faqs", profile.faqs.map((f, j) => (j === i ? { ...f, ...patch } : f)));
            return (
              <div key={i} className="grid gap-2 sm:grid-cols-[1fr_1.6fr_auto]">
                <input className={input} placeholder="Question" maxLength={BRAIN_LIMITS.faqQ} value={faq.q} onChange={(e) => update({ q: e.target.value })} />
                <textarea rows={2} className={area} placeholder="Answer" maxLength={BRAIN_LIMITS.faqA} value={faq.a} onChange={(e) => update({ a: e.target.value })} />
                <button type="button" aria-label="Remove question" onClick={() => set("faqs", profile.faqs.filter((_, j) => j !== i))} className="grid size-9 place-items-center rounded-lg border border-[#E2E8F0] text-[#94A3B8] hover:text-rose-600"><Trash2 className="size-3.5" /></button>
              </div>
            );
          })}
        </div>
      </section>

      {dirty && <div className="sticky bottom-3 flex items-center justify-end gap-2 rounded-xl border border-[#E2E8F0] bg-white/95 p-2 shadow-sm"><span className="text-[12px] text-[#64748B]">Unsaved changes</span><button type="button" onClick={() => void save()} disabled={busy !== null || !data.ready} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 text-[12px] font-semibold text-white disabled:opacity-50">{busy === "save" ? <Loader2 className="size-3.5 animate-spin" /> : <Save className="size-3.5" />} Save</button></div>}
    </div>
  );
}
