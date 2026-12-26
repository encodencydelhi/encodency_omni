"use client";

import { useEffect, useState } from "react";
import { CalendarClock, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { apiClient } from "@/lib/api/client";
import { companyScopeHeaders } from "@/lib/api/company-scope";
import { useTenancyContext } from "@/lib/api/tenancy-context";
import { ApiError } from "@/types/api";

interface WeeklyFacts {
  client: string; from: string; to: string;
  published: { total: number; byChannel: Record<string, number>; failed: number };
  conversations: { comments: number; mentions: number; leads: number; questions: number; complaints: number; praise: number; unanswered: number };
  reviews: { total: number; average: number | null; lowStar: number };
  whatsapp: { inbound: number };
  crm: { newLeads: number; wonDeals: number };
}
interface Preview { facts: WeeklyFacts; summary: { headline: string; wins: string[]; watch: string[]; nextSteps: string[] } | null; tokensConsumed: number }

const card = "rounded-xl border border-[#E2E8F0] bg-white p-4";
const errorText = (cause: unknown) => (ApiError.isApiError(cause) ? cause.message : cause instanceof Error ? cause.message : "Something went wrong.");

function Stat({ label, value, note }: { label: string; value: string | number; note?: string }) {
  return (
    <div className="rounded-lg border border-[#EEF2F7] p-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">{label}</p>
      <p className="mt-1 text-[20px] font-semibold text-[#0F172A]">{value}</p>
      {note && <p className="text-[11px] text-[#94A3B8]">{note}</p>}
    </div>
  );
}

/** The selected client's last 7 days, and the AI weekly report that Owners/Admins also receive every Monday at 9 AM IST. */
export function WeeklyReportPage() {
  const { companyId, clientId } = useTenancyContext();
  const [data, setData] = useState<Preview | null>(null);
  const [busy, setBusy] = useState<"load" | "ai" | null>(null);

  const load = async (ai: boolean) => {
    if (!companyId || !clientId) return;
    setBusy(ai ? "ai" : "load");
    try {
      setData(await apiClient.request<Preview>({ method: "POST", path: "/weekly-report/preview", headers: companyScopeHeaders(companyId, { "x-client-id": clientId }), body: { ai } }));
    } catch (cause) {
      toast.error(ai ? "Could not write the report" : "Could not load the week", { description: errorText(cause) });
    } finally {
      setBusy(null);
    }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    let active = true;
    void Promise.resolve().then(async () => {
      if (!active || !companyId || !clientId) return;
      setData(null);
      setBusy("load");
      try {
        const preview = await apiClient.request<Preview>({ method: "POST", path: "/weekly-report/preview", headers: companyScopeHeaders(companyId, { "x-client-id": clientId }), body: { ai: false } });
        if (active) setData(preview);
      } catch (cause) {
        if (active) toast.error("Could not load the week", { description: errorText(cause) });
      } finally { if (active) setBusy(null); }
    });
    return () => { active = false; };
  }, [companyId, clientId]);

  if (!companyId || !clientId) return <p className="p-6 text-[12.5px] text-[#64748B]">Select a client first.</p>;
  const f = data?.facts;
  return (
    <div className="mx-auto max-w-[1100px] space-y-4 p-1">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-sky-50 text-sky-600"><CalendarClock className="size-5" /></span>
          <div>
            <h1 className="text-[18px] font-semibold text-[#0F172A]">Weekly AI report{f ? ` · ${f.client}` : ""}</h1>
            <p className="text-[12px] text-[#64748B]">The last 7 days at a glance. Every Monday at 9 AM IST, Owners and Admins get this report with AI next steps (in-app, and by email per Settings → Notifications).</p>
          </div>
        </div>
        <button type="button" onClick={() => void load(true)} disabled={busy !== null} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 text-[12px] font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60">
          {busy === "ai" ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />} Write this week&apos;s report with AI
        </button>
      </header>

      {!f ? (
        <p className="flex items-center gap-2 p-6 text-[12.5px] text-[#64748B]"><Loader2 className="size-4 animate-spin" /> Loading the last 7 days…</p>
      ) : (
        <>
          <p className="text-[11.5px] text-[#94A3B8]">{new Date(f.from).toLocaleDateString("en-IN")} – {new Date(f.to).toLocaleDateString("en-IN")}</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Posts published" value={f.published.total} note={[Object.entries(f.published.byChannel).map(([k, v]) => `${k} ${v}`).join(" · "), f.published.failed ? `${f.published.failed} failed` : ""].filter(Boolean).join(" · ") || undefined} />
            <Stat label="Comments & mentions" value={f.conversations.comments + f.conversations.mentions} note={`${f.conversations.unanswered} waiting for a reply`} />
            <Stat label="Google reviews" value={f.reviews.total} note={f.reviews.average !== null ? `Average ${f.reviews.average}★${f.reviews.lowStar ? ` · ${f.reviews.lowStar} low` : ""}` : undefined} />
            <Stat label="New leads" value={f.crm.newLeads} note={`${f.crm.wonDeals} deals won · ${f.whatsapp.inbound} WhatsApp messages`} />
          </div>
          <div className="grid gap-3 sm:grid-cols-4">
            <Stat label="Leads in comments" value={f.conversations.leads} />
            <Stat label="Questions" value={f.conversations.questions} />
            <Stat label="Complaints" value={f.conversations.complaints} />
            <Stat label="Praise" value={f.conversations.praise} />
          </div>

          {data?.summary ? (
            <section className={card}>
              <h2 className="text-[15px] font-semibold text-[#0F172A]">{data.summary.headline}</h2>
              <div className="mt-3 grid gap-4 md:grid-cols-3">
                {([["Went well", data.summary.wins, "text-emerald-700"], ["Needs attention", data.summary.watch, "text-amber-700"], ["Next steps", data.summary.nextSteps, "text-[#1D4ED8]"]] as const).map(([title, items, color]) => (
                  <div key={title}>
                    <p className={`mb-1 text-[12px] font-semibold ${color}`}>{title}</p>
                    {items.length ? <ul className="list-disc space-y-1 pl-4 text-[12.5px] text-[#334155]">{items.map((i) => <li key={i}>{i}</li>)}</ul> : <p className="text-[12px] text-[#94A3B8]">Nothing here.</p>}
                  </div>
                ))}
              </div>
              <p className="mt-3 text-[11px] text-[#94A3B8]">AI used {data.tokensConsumed.toLocaleString("en-IN")} credits. Numbers come from Media360&apos;s own records; the AI only explains them.</p>
            </section>
          ) : (
            <p className="rounded-lg bg-[#F8FAFC] px-3 py-2 text-[12px] text-[#64748B]">Press &quot;Write this week&apos;s report with AI&quot; to see the summary and next steps now.</p>
          )}
        </>
      )}
    </div>
  );
}
