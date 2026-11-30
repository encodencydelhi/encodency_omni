"use client";

import { useEffect, useState } from "react";
import { History, RefreshCw } from "lucide-react";
import { useTenancyContext } from "@/lib/api/tenancy-context";
import { AI_CREDIT_SOURCE_LABELS, AI_CREDIT_STATUS_LABELS, aiCreditHistoryApi, type AiCreditHistoryPage } from "../../billing-data/ai-credit-history-api";
import { count, dateTime, shortDate } from "../../billing-data/selectors";
import { useBilling } from "../../store/billing-store";
import { Badge, Button, Section, SectionHeader, tdClass, thClass } from "../ui";

export function AiCreditHistoryCard() {
  const { companyId } = useTenancyContext();
  const { mode, retry } = useBilling();
  const [navigation, setNavigation] = useState<{ companyId: string | null; status: "all" | "pending"; cursors: (string | null)[] }>({ companyId: null, status: "all", cursors: [null] });
  const status = navigation.companyId === companyId ? navigation.status : "all";
  const cursors = navigation.companyId === companyId ? navigation.cursors : [null];
  const cursor = cursors.at(-1) ?? null;
  const key = JSON.stringify([companyId, status, cursor]);
  const [result, setResult] = useState<{ key: string; data?: AiCreditHistoryPage; error?: string } | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    if (!companyId || mode !== "live") return;
    const controller = new AbortController();
    aiCreditHistoryApi.list(companyId, { status, cursor }, controller.signal)
      .then(data => { if (!controller.signal.aborted) setResult({ key, data }); })
      .catch((error: unknown) => { if (!controller.signal.aborted) setResult({ key, error: error instanceof Error ? error.message : "Could not load AI credit history." }); });
    return () => controller.abort();
  }, [companyId, mode, status, cursor, key, reload]);

  const current = result?.key === key ? result : null;
  const data = current?.data;
  const loading = !current;
  const changeStatus = (next: "all" | "pending") => setNavigation({ companyId, status: next, cursors: [null] });

  return (
    <Section id="ai-credit-history">
      <SectionHeader id="ai-credit-history" title="AI credit history" icon={History} description="Credits are shared across this company's clients. History includes previous billing periods; the balance counts the current period." actions={<Button size="xs" icon={RefreshCw} onClick={retry}>Refresh balance & history</Button>} />
      {mode !== "live" ? <p className="px-4 pb-4 text-[12px] text-[#6B7890]">Request history is available for live accounts.</p> : !companyId ? <p className="px-4 pb-4 text-[12px] text-[#6B7890]">Select a company to see its credit history.</p> : <>
        <div className="flex flex-wrap items-center gap-2 border-t border-[#EEF1F5] px-4 py-2">
          <Button size="xs" variant={status === "all" ? "primary" : "secondary"} aria-pressed={status === "all"} onClick={() => changeStatus("all")}>All requests</Button>
          <Button size="xs" variant={status === "pending" ? "primary" : "secondary"} aria-pressed={status === "pending"} onClick={() => changeStatus("pending")}>Pending requests</Button>
          <p className="text-[11.5px] text-[#6B7890]">Requests pending for over 30 minutes need review. Their usage is not guessed or automatically charged.</p>
        </div>
        {current?.error ? <div className="px-4 py-4 text-[12px] text-rose-700"><p role="alert">{current.error}</p><Button size="xs" onClick={() => { setResult(null); setReload(value => value + 1); }}>Retry history</Button></div> : loading ? <p className="px-4 py-4 text-[12px] text-[#6B7890]" role="status">Loading AI credit history...</p> : !data?.items.length ? <p className="px-4 py-4 text-[12px] text-[#6B7890]">{status === "pending" ? "No pending AI requests." : "No AI request history yet. Older activity may not have request history."}</p> : <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-[12px]">
            <caption className="sr-only">AI credit usage, reservations and releases by request</caption>
            <thead><tr>{["Feature / request", "Created", "Status", "Used", "Reserved", "Released"].map(label => <th key={label} scope="col" className={thClass}>{label}</th>)}</tr></thead>
            <tbody>{data.items.map(item => <tr key={item.id} className="border-t border-[#EEF1F5]">
              <td className={tdClass}><p className="font-semibold text-[#0F1B3D]">{item.source ? AI_CREDIT_SOURCE_LABELS[item.source] ?? "AI request" : "AI request (feature unavailable)"}</p><p className="mt-0.5 font-mono text-[10.5px] text-[#6B7890]" title={item.requestId ? `Request ID: ${item.requestId}` : undefined}>{item.id}</p></td>
              <td className={tdClass}>{dateTime(item.createdAt)}<p className="mt-1 text-[11px] text-[#6B7890]">Period ends {shortDate(item.periodEnd)}</p></td>
              <td className={tdClass}><Badge tone={item.status === "used" || item.status === "released" ? "green" : "amber"}>{AI_CREDIT_STATUS_LABELS[item.status]}</Badge>{item.status === "needs_review" && <p className="mt-1 max-w-[190px] text-[11px] text-[#6B7890]">Ask an admin to reconcile this request with provider records.</p>}{item.status === "estimated" && <p className="mt-1 max-w-[190px] text-[11px] text-[#6B7890]">Legacy estimate; actual provider usage was not verified.</p>}</td>
              <td className={tdClass}>{count(item.used)}</td><td className={tdClass}>{count(item.reserved)}</td><td className={tdClass}>{count(item.released)}</td>
            </tr>)}</tbody>
          </table>
        </div>}
        <div className="flex items-center justify-between gap-2 border-t border-[#EEF1F5] px-4 py-2">
          <p className="text-[11.5px] text-[#6B7890]">Page {cursors.length}. Released credits are available again; they are not additional credits.</p>
          <div className="flex gap-2"><Button size="xs" disabled={loading || cursors.length <= 1} onClick={() => setNavigation({ companyId, status, cursors: cursors.slice(0, -1) })}>Previous</Button><Button size="xs" disabled={loading || !data?.nextCursor} onClick={() => { if (data?.nextCursor) setNavigation({ companyId, status, cursors: [...cursors, data.nextCursor] }); }}>Next</Button></div>
        </div>
      </>}
    </Section>
  );
}
