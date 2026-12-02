"use client";

import { useState } from "react";
import { AlertTriangle, Sparkles, Trophy } from "lucide-react";
import { getStoredCompanyId } from "@/lib/api/tenancy-storage";
import { cn } from "@/lib/utils/cn";
import { LIVE, useAdsData } from "../data-source";
import { metaAdsApi, type ApiAdsReview } from "../live/meta-ads-api";
import { btn, btnPrimary, Panel } from "./ui";

const fmt = (currency: string, n: number | null) =>
  n === null ? "—" : `${currency ? `${currency} ` : ""}${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

/**
 * Ads AI: each campaign's cost per lead for the last 7 full days against the 7 before, what needs a look and (on
 * request, metered) AI advice. Numbers come from Meta; nothing is changed on Meta from here.
 */
export function AdsAiCard() {
  const { accountId } = useAdsData();
  const [review, setReview] = useState<ApiAdsReview | null>(null);
  const [busy, setBusy] = useState<"check" | "ai" | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!LIVE) return null;

  async function run(ai: boolean) {
    const companyId = getStoredCompanyId();
    if (!companyId || !accountId) { setError("Choose an ad account first."); return; }
    setBusy(ai ? "ai" : "check"); setError(null);
    try { setReview(await metaAdsApi.aiReview(companyId, accountId, ai)); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not read the campaigns."); }
    finally { setBusy(null); }
  }

  const cur = review?.currency ?? "";
  return (
    <Panel
      className="mb-2 shadow-sm"
      title="Ads AI: cost per lead, this week vs last week"
      icon={<Sparkles className="size-4" />}
      action={
        <div className="flex gap-1.5">
          <button type="button" className={btn} disabled={!!busy} onClick={() => run(false)}>{busy === "check" ? "Checking…" : "Check campaigns"}</button>
          <button type="button" className={btnPrimary} disabled={!!busy} onClick={() => run(true)}>{busy === "ai" ? "Thinking…" : "Get AI advice"}</button>
        </div>
      }
    >
      {error && <p className="text-xs font-semibold text-rose-700">{error}</p>}
      {!review && !error && (
        <p className="text-xs text-slate-600">
          Compares every campaign&apos;s spend, leads and cost per lead for the last 7 full days with the 7 days before, and points out campaigns whose cost per
          lead rose 35% or more or that spent without a lead. &quot;Check campaigns&quot; is free; &quot;Get AI advice&quot; uses AI credits. Nothing is changed on Meta.
          A daily alert for the same problems is sent at 10:00 IST to owners and admins of the client.
        </p>
      )}
      {review && (
        <div className="space-y-3 text-xs">
          <p className="text-slate-600">
            {review.ranges.current.since} – {review.ranges.current.until} vs {review.ranges.previous.since} – {review.ranges.previous.until}:
            spend <strong>{fmt(cur, review.totals.spend)}</strong> (was {fmt(cur, review.totals.prevSpend)}), leads <strong>{review.totals.leads}</strong> (was {review.totals.prevLeads}).
          </p>
          {review.flags.length > 0 ? (
            <ul className="space-y-1">
              {review.flags.map((f) => (
                <li key={f.campaignId} className="flex items-start gap-1.5 rounded-sm border border-amber-200 bg-amber-50 px-2 py-1 text-amber-900">
                  <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />{f.text}
                </li>
              ))}
            </ul>
          ) : (
            <p className="font-semibold text-emerald-700">No campaign needs attention this week.</p>
          )}
          {review.best && (
            <p className="flex items-center gap-1.5 text-slate-700">
              <Trophy className="size-3.5 text-amber-500" aria-hidden="true" />
              Cheapest per lead: <strong>{review.best.name}</strong> — {fmt(cur, review.best.cpl)} per lead ({review.best.leads} leads)
            </p>
          )}
          {review.campaigns.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left">
                <thead className="text-[10.5px] uppercase text-slate-500">
                  <tr><th className="py-1">Campaign</th><th className="text-right">Spend</th><th className="text-right">Leads</th><th className="text-right">CPL</th><th className="text-right">Last week CPL</th><th className="text-right">Change</th></tr>
                </thead>
                <tbody>
                  {review.campaigns.slice(0, 10).map((c) => (
                    <tr key={c.id} className="border-t border-slate-100">
                      <td className="max-w-[240px] truncate py-1 font-semibold text-slate-900" title={c.name}>{c.name}</td>
                      <td className="text-right tabular-nums">{fmt(cur, c.spend)}</td>
                      <td className="text-right tabular-nums">{c.leads}</td>
                      <td className="text-right tabular-nums">{fmt(cur, c.cpl)}</td>
                      <td className="text-right tabular-nums">{fmt(cur, c.prevCpl)}</td>
                      <td className={cn("text-right tabular-nums font-semibold", c.cplChange === null ? "text-slate-400" : c.cplChange > 0 ? "text-rose-700" : "text-emerald-700")}>
                        {c.cplChange === null ? "—" : `${c.cplChange > 0 ? "+" : ""}${Math.round(c.cplChange * 100)}%`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {review.aiError && <p className="font-semibold text-rose-700">{review.aiError}</p>}
          {review.advice && (
            <div className="rounded-sm border border-blue-200 bg-blue-50/60 p-2.5">
              {review.advice.summary && <p className="text-slate-800">{review.advice.summary}</p>}
              <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-slate-800">
                {review.advice.actions.map((a, i) => (
                  <li key={i}><strong>{a.campaign}:</strong> {a.action}{a.why && <span className="text-slate-500"> — {a.why}</span>}</li>
                ))}
              </ol>
              <p className="mt-1.5 text-[10.5px] text-slate-500">AI suggestions from the numbers above. Review before changing anything in Meta.</p>
            </div>
          )}
        </div>
      )}
    </Panel>
  );
}
