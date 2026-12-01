"use client";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Copy,
  Inbox,
  Layers3,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Notice,
  PageTitle,
  Skeleton,
  x,
} from "@/features/admin/x/components/ui";
import { useTenancyContext } from "@/lib/api/tenancy-context";
import {
  growthApi,
  message,
  record,
  string,
  type Action,
  type AiInput,
  type Artifact,
  type GrowthApi,
  type Workspace,
} from "./growth-api";
import { AiCreditPreview } from "./ai-credit-preview";
import { VoiceBrief } from "./voice-brief";
import { CreativeVariations } from "./creative-variations";
import { GrowthNextTools, type NextTool } from "./growth-next-tools";

const TABS = [
  ["today", "Today"],
  ["inbox", "Unified inbox"],
  ["revenue", "Lead → revenue"],
  ["campaign", "Campaign kit"],
  ["knowledge", "Documents → Brain"],
  ["check", "Fact checker"],
  ["approvals", "Client links"],
  ["creative", "Creative formats"],
  ["compare", "Compare campaigns"],
  ["agency", "Agency queue"],
  ["budget", "Client AI budget"],
  ["widget", "Website enquiries"],
  ["threads", "Conversations"],
  ["reuse", "Content reuse"],
  ["validity", "Fact validity"],
  ["costs", "Campaign spend"],
  ["profit", "Profitability"],
] as const;
type Tab = (typeof TABS)[number][0];
type Context = {
  api: GrowthApi;
  workspace: Workspace;
  refresh: () => void;
  version: number;
};
const date = (value: string) =>
  new Date(value).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
function useLoad<T>(
  load: (signal: AbortSignal) => Promise<T>,
  version: number | string = 0,
) {
  const [data, setData] = useState<T | null>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    Promise.resolve()
      .then(() => {
        if (controller.signal.aborted) return;
        setLoading(true);
        setError("");
        return load(controller.signal);
      })
      .then((result) => {
        if (!controller.signal.aborted && result !== undefined) setData(result);
      })
      .catch((cause) => {
        if (!controller.signal.aborted) setError(message(cause));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [load, version]);
  return { data, error, loading };
}
function useOperation(refresh?: () => void) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const run = async (action: () => Promise<unknown>, success?: string) => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await action();
      if (!alive.current) return;
      if (success) toast.success(success);
      refresh?.();
      return result;
    } catch (cause) {
      if (alive.current) setError(message(cause));
    } finally {
      if (alive.current) setBusy(false);
    }
  };
  return { busy, error, run };
}
function Failure({ error }: { error: string }) {
  return error ? (
    <Notice tone="red" title="Could not complete this request">
      {error}
    </Notice>
  ) : null;
}
function Loading() {
  return (
    <div aria-label="Loading workspace" role="status" className="space-y-3">
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}
function Panel({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <Card className="space-y-4 p-4 sm:p-5">
      <div>
        <h2 className="text-sm font-semibold text-[#0F1B3D]">{title}</h2>
        {description && (
          <p className="mt-1 text-xs leading-5 text-[#6B7890]">{description}</p>
        )}
      </div>
      {children}
    </Card>
  );
}
function Money({ values }: { values: Record<string, number> }) {
  return (
    <>
      {Object.entries(values).map(([currency, amount]) => (
        <span className="mr-3 inline-block tabular-nums" key={currency}>
          {amount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}{" "}
          {currency === "UNSPECIFIED" ? "(currency not recorded)" : currency}
        </span>
      ))}
      {!Object.keys(values).length && <span>—</span>}
    </>
  );
}
async function copy(value: string) {
  try {
    await navigator.clipboard.writeText(value);
    toast.success("Copied");
  } catch {
    toast.error("Clipboard unavailable. Select and copy the text.");
  }
}

export function GrowthPage() {
  const tenancy = useTenancyContext();
  return (
    <GrowthWorkspace
      key={`${tenancy.companyId}:${tenancy.clientId}`}
      companyId={tenancy.companyId}
      clientId={tenancy.clientId}
      isReady={tenancy.isReady}
    />
  );
}
function GrowthWorkspace({
  companyId,
  clientId,
  isReady,
}: {
  companyId: string;
  clientId: string;
  isReady: boolean;
}) {
  const api = useMemo(
      () => growthApi(companyId, clientId),
      [companyId, clientId],
    ),
    [version, setVersion] = useState(0),
    [tab, setTab] = useState<Tab>("today");
  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => {
    const tool = new URLSearchParams(window.location.search).get("tool");
    if (TABS.some(([id]) => id === tool))
      queueMicrotask(() => setTab(tool as Tab));
  }, []);
  const load = useCallback(
    async (signal: AbortSignal) => {
      if (!isReady || !companyId) return null;
      const status = await api.status(signal);
      if (!status.ready) return { ready: false, workspace: null };
      return {
        ready: true,
        workspace: clientId ? await api.workspace(signal) : null,
      };
    },
    [api, isReady, companyId, clientId],
  );
  const state = useLoad(load, version),
    workspace = state.data?.workspace;
  return (
    <div className="-mx-4 -my-5 min-h-[calc(100dvh-140px)] bg-[#F6F8FB] px-4 py-4 sm:-mx-5 sm:px-5 xl:-mx-6 xl:px-6">
      <div
        className="mx-auto flex max-w-[1440px] flex-col gap-4"
        data-testid="growth-workspace"
      >
        <PageTitle
          title={
            <span className="flex items-center gap-2">
              <Layers3 className="size-5" />
              Growth workspace
            </span>
          }
          description="Turn client facts, conversations and content into the next useful action."
          actions={
            <Button
              size="sm"
              icon={RefreshCw}
              loading={state.loading}
              disabled={state.loading}
              onClick={refresh}
            >
              Refresh
            </Button>
          }
        />
        <Failure error={state.error} />
        {state.loading && !state.data ? (
          <Loading />
        ) : state.data && !state.data.ready ? (
          <Notice tone="amber" title="Workspace update pending">
            Your administrator needs to finish the workspace server update.
            Existing modules are still available.
          </Notice>
        ) : state.data?.ready ? (
          <>
            <Card className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div>
                <p className="text-[11px] text-[#6B7890]">Selected client</p>
                <p className="text-sm font-semibold text-[#0F1B3D]">
                  {workspace?.client.displayName ??
                    workspace?.client.name ??
                    "No client selected"}
                </p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" href="/admin/ai-brain">
                  AI Brain
                </Button>
                <Button size="sm" href="/admin/content">
                  Content Studio
                </Button>
                <Button size="sm" href="/admin/billing#ai-credits">
                  AI credits
                </Button>
              </div>
            </Card>
            <div className={`${x.card} overflow-hidden`}>
              <div
                role="tablist"
                aria-label="Growth tools"
                className="flex overflow-x-auto px-2 custom-scrollbar"
              >
                {TABS.map(([id, label], index) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    id={`growth-tab-${id}`}
                    aria-selected={tab === id}
                    aria-controls={`growth-panel-${id}`}
                    tabIndex={tab === id ? 0 : -1}
                    className={`h-12 shrink-0 whitespace-nowrap border-b-2 px-3 text-xs font-semibold ${x.focus} ${tab === id ? "border-blue-600 text-blue-600" : "border-transparent text-[#6B7890] hover:bg-[#F8FAFC]"}`}
                    onClick={() => setTab(id)}
                    onKeyDown={(e) => {
                      const next =
                        e.key === "ArrowRight"
                          ? (index + 1) % TABS.length
                          : e.key === "ArrowLeft"
                            ? (index + TABS.length - 1) % TABS.length
                            : e.key === "Home"
                              ? 0
                              : e.key === "End"
                                ? TABS.length - 1
                                : null;
                      if (next !== null) {
                        e.preventDefault();
                        const nextTab = TABS[next];
                        if (!nextTab) return;
                        const nextId = nextTab[0];
                        setTab(nextId);
                        document
                          .getElementById(`growth-tab-${nextId}`)
                          ?.focus();
                      }
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div
              role="tabpanel"
              id={`growth-panel-${tab}`}
              aria-labelledby={`growth-tab-${tab}`}
              className="min-w-0 space-y-4"
            >
              {tab === "agency" ? (
                <Agency api={api} version={version} />
              ) : !workspace ? (
                <Card>
                  <EmptyState
                    icon={Layers3}
                    title="Choose a client"
                    description="Use the client switcher to open these tools. The agency queue is available across clients you can access."
                  />
                </Card>
              ) : (
                <>
                  {Object.values(workspace.coverage).some(Boolean) && (
                    <Notice
                      tone="amber"
                      title="Showing recent workspace records"
                    >
                      Some sections exceed the workspace preview limit. Open the
                      source modules for the complete history.
                    </Notice>
                  )}
                  {tab === "today" && (
                    <Today
                      api={api}
                      workspace={workspace}
                      version={version}
                      refresh={refresh}
                    />
                  )}
                  {tab === "inbox" && (
                    <UnifiedInbox
                      api={api}
                      workspace={workspace}
                      version={version}
                      refresh={refresh}
                    />
                  )}
                  {tab === "revenue" && (
                    <LeadRevenue
                      api={api}
                      workspace={workspace}
                      version={version}
                      refresh={refresh}
                    />
                  )}
                  {tab === "campaign" && (
                    <AiTool
                      key="campaign"
                      task="campaign_kit"
                      api={api}
                      workspace={workspace}
                      refresh={refresh}
                    />
                  )}
                  {tab === "knowledge" && (
                    <Documents
                      api={api}
                      workspace={workspace}
                      version={version}
                      refresh={refresh}
                    />
                  )}
                  {tab === "check" && (
                    <AiTool
                      key="check"
                      task="fact_check"
                      api={api}
                      workspace={workspace}
                      refresh={refresh}
                    />
                  )}
                  {tab === "approvals" && (
                    <ClientLinks
                      api={api}
                      workspace={workspace}
                      version={version}
                      refresh={refresh}
                    />
                  )}
                  {tab === "creative" && <CreativeVariations />}
                  {(
                    [
                      "budget",
                      "widget",
                      "threads",
                      "reuse",
                      "validity",
                      "costs",
                      "profit",
                    ] as string[]
                  ).includes(tab) && (
                    <GrowthNextTools
                      key={tab}
                      tool={tab as NextTool}
                      companyId={companyId}
                      clientId={clientId}
                      workspace={workspace}
                    />
                  )}
                  {tab === "compare" && (
                    <CampaignComparison
                      api={api}
                      workspace={workspace}
                      version={version}
                      refresh={refresh}
                    />
                  )}
                </>
              )}
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}

function ActionRows({
  items,
  onOpen,
}: {
  items: Action[];
  onOpen?: (action: Action) => void;
}) {
  return (
    <div className="divide-y divide-[#EEF1F5]">
      {items.map((action) => (
        <div
          key={action.id}
          className="flex items-start justify-between gap-3 py-3"
        >
          <div className="min-w-0">
            <p className="break-words text-[13px] font-medium text-[#0F1B3D]">
              {action.title}
            </p>
            <p className="mt-1 text-xs leading-5 text-[#6B7890]">
              {action.reason}
            </p>
          </div>
          {onOpen ? (
            <Button size="sm" onClick={() => onOpen(action)}>
              Open
            </Button>
          ) : (
            <Button size="sm" href={action.href}>
              Open
            </Button>
          )}
        </div>
      ))}
    </div>
  );
}
function Today({ api, version }: Context) {
  const loader = useCallback(
      (signal: AbortSignal) => api.actions(signal),
      [api],
    ),
    state = useLoad(loader, version);
  return (
    <Panel
      title="Your next three actions"
      description="Suggestions come from saved tasks, review states, publishing failures and lead keywords. Review each source before acting."
    >
      <Failure error={state.error} />
      {state.loading && !state.data ? (
        <Loading />
      ) : state.data?.daily.length ? (
        <>
          <ActionRows items={state.data.daily} />
          <details>
            <summary className="cursor-pointer text-xs font-medium text-blue-700">
              View full work queue ({state.data.items.length})
            </summary>
            <ActionRows items={state.data.items.slice(3)} />
          </details>
        </>
      ) : (
        <EmptyState
          icon={CheckCircle2}
          title="No pending actions found"
          description="New CRM tasks, pending content reviews and publishing failures will appear here."
        />
      )}
    </Panel>
  );
}

function UnifiedInbox(ctx: Context) {
  const { api, workspace, version, refresh } = ctx,
    loader = useCallback(
      async (signal: AbortSignal) => {
        const [inbox, settings] = await Promise.all([
          api.inbox(signal),
          api.settings(signal),
        ]);
        return { ...inbox, settings };
      },
      [api],
    ),
    state = useLoad(loader, version),
    operation = useOperation(refresh);
  const [query, setQuery] = useState(""),
    [status, setStatus] = useState("open"),
    [platform, setPlatform] = useState("all"),
    [reply, setReply] = useState<string | null>(null);
  const items = (state.data?.items ?? [])
    .filter(
      (item) =>
        (status === "all" || item.state.status === status) &&
        (platform === "all" || item.platform === platform) &&
        item.text.toLowerCase().includes(query.toLowerCase()),
    )
    .sort(
      (a, b) => Number(b.priority === "high") - Number(a.priority === "high"),
    );
  return (
    <>
      <Panel
        title="Unified inbox"
        description="Recent activity retained by connected channel watchers. Social snippets and Google ratings may be incomplete; open the source channel for the full conversation."
      >
        <div className="flex flex-wrap gap-2">
          <input
            aria-label="Search inbox"
            className={`${x.input} !w-auto flex-1`}
            placeholder="Search enquiries…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            aria-label="Inbox status"
            className={`${x.input} !w-auto`}
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            {["open", "snoozed", "resolved", "all"].map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
          <select
            aria-label="Inbox channel"
            className={`${x.input} !w-auto`}
            value={platform}
            onChange={(e) => setPlatform(e.target.value)}
          >
            {[
              "all",
              "whatsapp",
              "facebook",
              "instagram",
              "linkedin",
              "youtube",
              "google_business",
            ].map((v) => (
              <option key={v} value={v}>
                {v.replaceAll("_", " ")}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[#F8FAFC] p-3">
          <div>
            <p className="text-xs font-medium">Hot lead alerts</p>
            <p className="mt-1 text-[11px] text-[#6B7890]">
              Opt in to in-app alerts for new buying-intent keywords. Assigned
              member receives the alert; otherwise the member who enabled alerts
              does.
            </p>
          </div>
          <Button
            size="sm"
            disabled={operation.busy || !state.data}
            onClick={() =>
              void operation.run(
                () => api.saveSettings(!state.data!.settings.hotLeadAlerts),
                "Alert setting updated",
              )
            }
          >
            {state.data?.settings.hotLeadAlerts
              ? "Disable alerts"
              : "Enable alerts"}
          </Button>
        </div>
        <Failure error={state.error || operation.error} />
        {state.loading && !state.data ? (
          <Loading />
        ) : items.length ? (
          <div className="divide-y divide-[#EEF1F5]">
            {items.map((item) => (
              <article key={item.key} className="space-y-3 py-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge>{item.platform.replaceAll("_", " ")}</Badge>
                  {item.priority === "high" && (
                    <Badge tone="amber">Priority</Badge>
                  )}
                  {item.snippetOnly && <Badge>Partial source snapshot</Badge>}
                  <time className="text-[11px] text-[#6B7890]">
                    {date(item.at)}
                  </time>
                </div>
                <p className="whitespace-pre-wrap break-words text-[13px] leading-6 text-[#24324F]">
                  {item.text}
                </p>
                {item.signal.reason && (
                  <p className="text-xs text-amber-800">
                    {item.signal.reason} · Review the original enquiry.
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  <select
                    aria-label={`Assign ${item.platform} enquiry`}
                    className={`${x.input} !w-auto !max-w-full`}
                    disabled={operation.busy}
                    value={item.state.assignedMembershipId ?? ""}
                    onChange={(e) =>
                      void operation.run(
                        () =>
                          api.updateInbox(item, {
                            assignedMembershipId: e.target.value || null,
                          }),
                        "Assignment updated",
                      )
                    }
                  >
                    <option value="">Unassigned</option>
                    {workspace.members.map((m) => (
                      <option value={m.id} key={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label={`Status of ${item.platform} enquiry`}
                    className={`${x.input} !w-auto`}
                    value={item.state.status}
                    disabled={operation.busy}
                    onChange={(e) =>
                      void operation.run(
                        () => api.updateInbox(item, { status: e.target.value }),
                        "Inbox status updated",
                      )
                    }
                  >
                    {["open", "snoozed", "resolved"].map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                  <Button
                    size="sm"
                    disabled={operation.busy}
                    onClick={() =>
                      void operation.run(
                        () =>
                          api.updateInbox(item, {
                            priority:
                              item.state.priority === "high"
                                ? "normal"
                                : "high",
                          }),
                        "Priority updated",
                      )
                    }
                  >
                    {item.state.priority === "high"
                      ? "Remove manual priority"
                      : "Mark priority"}
                  </Button>
                  <Button
                    size="sm"
                    disabled={operation.busy}
                    onClick={() =>
                      void operation.run(
                        () => api.followUp(item.key),
                        "CRM follow-up task is ready",
                      )
                    }
                  >
                    Create follow-up
                  </Button>
                  {item.canDraft && (
                    <Button
                      size="sm"
                      icon={Sparkles}
                      onClick={() => setReply(item.key)}
                    >
                      Suggest reply
                    </Button>
                  )}
                  <Button size="sm" href={item.href}>
                    Open channel
                  </Button>
                </div>
                {reply === item.key && (
                  <AiTool
                    key={item.key}
                    task="reply"
                    api={api}
                    workspace={workspace}
                    sourceKey={item.key}
                    refresh={refresh}
                  />
                )}
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Inbox}
            title="No matching activity"
            description="Connect channels and let their watchers sync, or change the filters. Historical conversations are not imported by this view."
          />
        )}
      </Panel>
    </>
  );
}

function LeadRevenue({ api, workspace, version, refresh }: Context) {
  const loader = useCallback(
      (signal: AbortSignal) => api.revenue(signal),
      [api],
    ),
    state = useLoad(loader, version),
    operation = useOperation(refresh);
  const [lead, setLead] = useState(""),
    [campaign, setCampaign] = useState(""),
    [deal, setDeal] = useState("");
  return (
    <Panel
      title="Lead to revenue"
      description="Connect a CRM lead to its campaign and deal. Existing CRM lead conversions are reused. Won deals represent booked value; payment collection is not verified."
    >
      <Failure error={state.error || operation.error} />
      {state.data && (
        <div className="grid gap-3 sm:grid-cols-3">
          <Metric label="Won linked deals" value={state.data.wonDealCount} />
          <Metric
            label="Leads without campaign attribution"
            value={state.data.unattributedLeads}
          />
          <Metric
            label="Booked revenue"
            value={<Money values={state.data.bookedRevenueByCurrency} />}
          />
        </div>
      )}
      <form
        className="grid gap-3 rounded-lg bg-[#F8FAFC] p-3 md:grid-cols-3"
        onSubmit={(e) => {
          e.preventDefault();
          void operation.run(
            () => api.attribute(lead, campaign || null, deal || null),
            "Lead attribution saved",
          );
        }}
      >
        <label className="text-xs">
          Lead
          <select
            required
            className={`${x.input} mt-1`}
            aria-label="Lead"
            value={lead}
            onChange={(e) => {
              const id = e.target.value,
                item = state.data?.items.find((l) => l.leadId === id);
              setLead(id);
              setCampaign(item?.campaignId ?? "");
              setDeal(item?.dealId ?? "");
            }}
          >
            <option value="">Choose lead</option>
            {workspace.leads.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs">
          Campaign
          <select
            className={`${x.input} mt-1`}
            aria-label="Campaign"
            value={campaign}
            onChange={(e) => setCampaign(e.target.value)}
          >
            <option value="">Unattributed</option>
            {workspace.campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs">
          Deal
          <select
            className={`${x.input} mt-1`}
            aria-label="Deal"
            value={deal}
            onChange={(e) => setDeal(e.target.value)}
          >
            <option value="">Use CRM conversion if available</option>
            {workspace.deals.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
        <div className="md:col-span-3">
          <Button
            type="submit"
            size="sm"
            variant="primary"
            disabled={!lead || operation.busy}
            loading={operation.busy}
          >
            Save attribution
          </Button>
        </div>
      </form>
      {state.loading && !state.data ? (
        <Loading />
      ) : state.data?.items.length ? (
        <div className="divide-y divide-[#EEF1F5]">
          {state.data.items.map((item) => (
            <details className="py-3" key={item.leadId}>
              <summary className="cursor-pointer text-[13px] text-[#0F1B3D]">
                {item.name}{" "}
                <span className="ml-2 text-xs text-[#6B7890]">
                  {item.campaignId
                    ? (workspace.campaigns.find((c) => c.id === item.campaignId)
                        ?.name ?? "Linked campaign")
                    : "No campaign"}{" "}
                  ·{" "}
                  {item.won
                    ? "Won deal"
                    : item.dealId
                      ? "Deal in progress"
                      : "No linked deal"}
                </span>
              </summary>
              <p className="mt-2 text-xs text-[#6B7890]">
                Recorded source: {item.source ?? "Not recorded"}
              </p>
              <ol className="ml-2 mt-3 space-y-3 border-l border-[#DCE2EA] pl-4">
                {item.timeline.map((event, i) => (
                  <li key={`${event.type}:${i}`} className="text-xs">
                    <p>{event.label}</p>
                    <time className="text-[#6B7890]">{date(event.at)}</time>
                  </li>
                ))}
              </ol>
            </details>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Layers3}
          title="No CRM leads yet"
          description="Capture leads in CRM, then connect campaigns and deals here."
        />
      )}
    </Panel>
  );
}
function Metric({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-lg border border-[#E4E9F0] p-3">
      <p className="text-[11px] text-[#6B7890]">{label}</p>
      <div className="mt-1 break-words text-lg font-semibold text-[#0F1B3D]">
        {value}
      </div>
    </div>
  );
}

function AiTool({
  api,
  workspace,
  refresh,
  task,
  artifactId,
  sourceKey,
}: {
  api: GrowthApi;
  workspace: Workspace;
  refresh: () => void;
  task: AiInput["task"];
  artifactId?: string;
  sourceKey?: string;
}) {
  const [text, setText] = useState(() =>
      task === "fact_check" && typeof window !== "undefined"
        ? (workspace.drafts.find(
            (d) =>
              d.id === new URLSearchParams(window.location.search).get("draft"),
          )?.content ?? "")
        : "",
    ),
    [compact, setCompact] = useState(true),
    [result, setResult] = useState<Artifact | null>(null),
    operation = useOperation();
  const input: AiInput = {
    task,
    text,
    compact,
    ...(artifactId ? { artifactId } : {}),
    ...(sourceKey ? { sourceKey } : {}),
  };
  const kind = task === "document" ? "BRAIN_DRAFT" : task.toUpperCase(),
    history = workspace.artifacts.filter((a) => a.kind === kind);
  const title =
    task === "campaign_kit"
      ? "One brief → campaign kit"
      : task === "document"
        ? "Extract a Brain draft"
        : task === "reply"
          ? "Suggested customer reply"
          : "AI fact checker";
  const valid =
    task === "document"
      ? Boolean(artifactId)
      : task === "reply"
        ? Boolean(sourceKey)
        : Boolean(text.trim());
  return (
    <Panel
      title={title}
      description={
        task === "fact_check"
          ? "Advisory review against this client’s saved Brain. Unsupported claims need human review; the check cannot guarantee accuracy."
          : task === "document"
            ? "Extract only stated facts, then review them in AI Brain before saving."
            : task === "reply"
              ? "Review the original conversation and facts before copying a reply into its channel."
              : "Prepare captions, creative briefs, WhatsApp copy and a proposed posting sequence for review."
      }
    >
      <Failure error={operation.error} />
      {task === "fact_check" && (
        <label className="block text-xs">
          Start from a saved draft
          <select
            className={`${x.input} mt-1`}
            value=""
            onChange={(e) => {
              const draft = workspace.drafts.find(
                (d) => d.id === e.target.value,
              );
              if (draft) setText(draft.content);
            }}
          >
            <option value="">Choose a draft (optional)</option>
            {workspace.drafts.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title ?? "Untitled draft"}
              </option>
            ))}
          </select>
        </label>
      )}
      {task !== "document" && (
        <>
          <VoiceBrief
            onTranscript={(value) =>
              setText((current) =>
                `${current}${current ? "\n" : ""}${value}`.slice(0, 8000),
              )
            }
          />
          <label className="block text-xs font-medium">
            {task === "fact_check"
              ? "Content to check"
              : task === "reply"
                ? "Reply guidance (optional)"
                : "Campaign brief"}
            <textarea
              className={`${x.textarea} mt-1`}
              rows={task === "reply" ? 2 : 5}
              maxLength={task === "reply" ? 500 : 8000}
              aria-label={
                task === "fact_check"
                  ? "Content to check"
                  : task === "reply"
                    ? "Reply guidance (optional)"
                    : "Campaign brief"
              }
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={
                task === "campaign_kit"
                  ? "Goal, audience, dates, channels and the offer already saved in the Brain…"
                  : task === "fact_check"
                    ? "Paste a post or campaign claim to review…"
                    : "Add a short instruction for the reply…"
              }
            />
          </label>
        </>
      )}
      <fieldset className="flex flex-wrap gap-4 text-xs">
        <legend className="mb-2 font-medium">Draft size</legend>
        <label className="flex items-center gap-2">
          <input
            type="radio"
            name={`mode-${task}`}
            checked={compact}
            onChange={() => setCompact(true)}
          />
          Compact · shorter input and output
        </label>
        <label className="flex items-center gap-2">
          <input
            type="radio"
            name={`mode-${task}`}
            checked={!compact}
            onChange={() => setCompact(false)}
          />
          Full
        </label>
      </fieldset>
      <AiCreditPreview
        identity={JSON.stringify(input)}
        disabled={!valid}
        estimate={() => api.quote(input)}
        onGenerate={async (quote) => {
          const artifact = await api.generate(input, quote.quoteHash);
          setResult(artifact);
          refresh();
        }}
      />
      {history.length > 0 && (
        <label className="block text-xs">
          Recent saved results
          <select
            className={`${x.input} mt-1`}
            aria-label="Recent saved results"
            value={result?.id ?? ""}
            disabled={operation.busy}
            onChange={(e) => {
              const id = e.target.value;
              if (!id) {
                setResult(null);
                return;
              }
              void operation.run(async () => {
                setResult(await api.artifact(id));
              });
            }}
          >
            <option value="">Choose a result</option>
            {result && !history.some((a) => a.id === result.id) && (
              <option value={result.id}>{result.label}</option>
            )}
            {history.map((a) => (
              <option value={a.id} key={a.id}>
                {a.label} · {date(a.createdAt)}
              </option>
            ))}
          </select>
        </label>
      )}
      {result && (
        <ArtifactResult
          key={result.id}
          artifact={result}
          api={api}
          refresh={refresh}
        />
      )}
    </Panel>
  );
}

function ArtifactResult({
  artifact,
  api,
  refresh,
}: {
  artifact: Artifact;
  api: GrowthApi;
  refresh: () => void;
}) {
  const payload = record(artifact.payload),
    operation = useOperation(refresh),
    [applied, setApplied] = useState(Boolean(artifact.appliedAt));
  const posts = Array.isArray(payload.posts) ? payload.posts.map(record) : [],
    findings = Array.isArray(payload.findings)
      ? payload.findings.map(record)
      : [];
  return (
    <div className="space-y-3 rounded-lg border border-[#E4E9F0] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">{artifact.label}</h3>
        <Badge tone="blue">Review draft</Badge>
      </div>
      <Failure error={operation.error} />
      {typeof payload.tokensConsumed === "number" && (
        <p className="text-[11px] text-[#6B7890]">
          Actual usage: {payload.tokensConsumed.toLocaleString()} AI credits
        </p>
      )}
      {artifact.kind === "BRAIN_DRAFT" ? (
        <>
          <p className="text-xs text-[#6B7890]">
            Open the extracted facts in the Brain editor, check them, then save.
            Existing facts can be replaced only after your review.
          </p>
          <Button
            size="sm"
            variant="primary"
            href={`/admin/ai-brain?draft=${artifact.id}`}
          >
            Review in AI Brain
          </Button>
        </>
      ) : artifact.kind === "CAMPAIGN_KIT" ? (
        <>
          <p className="text-xs leading-5">{string(payload.goal)}</p>
          <ol className="space-y-3">
            {posts.map((post, i) => (
              <li key={i} className="rounded-md bg-[#F8FAFC] p-3">
                <p className="text-[11px] font-semibold text-blue-700">
                  Day {Number(post.dayOffset) + 1} ·{" "}
                  {string(post.channel).replaceAll("_", " ")}
                </p>
                <p className="mt-1 text-[13px] font-medium">
                  {string(post.title)}
                </p>
                <p className="mt-2 whitespace-pre-wrap break-words text-xs leading-6">
                  {string(post.content)}
                </p>
                <p className="mt-2 text-[11px] text-[#6B7890]">
                  Creative: {string(post.creativeBrief)}
                </p>
              </li>
            ))}
          </ol>
          {Boolean(payload.whatsapp) && (
            <div className="space-y-2">
              <p className="text-xs font-medium">
                WhatsApp copy · review template and recipient rules in WhatsApp
              </p>
              <p className="whitespace-pre-wrap break-words text-xs leading-6">
                {string(payload.whatsapp)}
              </p>
              <Button
                size="sm"
                icon={Copy}
                onClick={() => void copy(string(payload.whatsapp))}
              >
                Copy WhatsApp draft
              </Button>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="primary"
              disabled={applied || operation.busy}
              loading={operation.busy}
              onClick={() =>
                void operation.run(async () => {
                  await api.applyKit(artifact);
                  setApplied(true);
                }, "Campaign and drafts created")
              }
            >
              {applied
                ? "Campaign drafts created"
                : "Create campaign & content drafts"}
            </Button>
            <Button size="sm" href="/admin/campaigns">
              Open campaigns
            </Button>
            <Button size="sm" href="/admin/content">
              Review content
            </Button>
            <Button size="sm" href="/admin/calendar">
              Plan dates
            </Button>
          </div>
          <p className="text-[11px] text-[#6B7890]">
            Day offsets are a proposal. Choose final dates and destinations in
            Calendar after reviewing the drafts.
          </p>
        </>
      ) : artifact.kind === "REPLY" ? (
        <>
          <p className="whitespace-pre-wrap break-words text-[13px] leading-6">
            {string(payload.reply)}
          </p>
          <p className="text-xs text-[#6B7890]">{string(payload.reviewNote)}</p>
          <Button
            size="sm"
            icon={Copy}
            onClick={() => void copy(string(payload.reply))}
          >
            Copy suggested reply
          </Button>
        </>
      ) : artifact.kind === "FACT_CHECK" ? (
        <>
          <p className="text-xs leading-5">{string(payload.summary)}</p>
          {findings.length ? (
            findings.map((finding, i) => (
              <div
                key={i}
                className="space-y-2 rounded-md bg-[#F8FAFC] p-3 text-xs"
              >
                <Badge
                  tone={
                    finding.status === "supported"
                      ? "green"
                      : finding.status === "contradicted"
                        ? "red"
                        : "amber"
                  }
                >
                  {string(finding.status)}
                </Badge>
                <p className="break-words font-medium">
                  {string(finding.claim)}
                </p>
                <p className="break-words leading-5">
                  {string(finding.reason)}
                </p>
                {finding.brainEvidence ? (
                  <blockquote className="break-words border-l-2 border-blue-300 pl-3">
                    Brain evidence: {string(finding.brainEvidence)}
                  </blockquote>
                ) : (
                  <p className="text-amber-800">
                    No matching Brain evidence was returned.
                  </p>
                )}
                {Boolean(finding.suggestedFix) && (
                  <p className="break-words">
                    Suggested revision: {string(finding.suggestedFix)}
                  </p>
                )}
              </div>
            ))
          ) : (
            <p className="text-xs text-[#6B7890]">
              No structured findings were returned. Review the content manually.
            </p>
          )}
        </>
      ) : null}
    </div>
  );
}

function Documents({ api, workspace, refresh, version }: Context) {
  const [cursor, setCursor] = useState<string | undefined>(undefined);
  const loader = useCallback(
    (signal: AbortSignal) => api.artifacts("DOCUMENT", cursor, signal),
    [api, cursor],
  );
  const history = useLoad(loader, version);
  const [selected, setSelected] = useState<Artifact | null>(null),
    operation = useOperation(refresh),
    [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const documents = history.data?.items ?? [];
  return (
    <>
      <Panel
        title="Documents → AI Brain"
        description="Upload a text PDF, TXT, Markdown, CSV or JSON file up to 2 MB. Up to 20 PDF pages are read. Scanned images need readable text first."
      >
        <Failure error={operation.error || history.error} />
        <label className="block text-xs font-medium">
          Import a source document
          <input
            aria-label="Import source document"
            className={`${x.input} mt-1 !h-auto py-2`}
            type="file"
            accept=".pdf,.txt,.md,.csv,.json"
            disabled={operation.busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file)
                void operation.run(async () => {
                  setSelected(await api.upload(file));
                }, "Document text is ready for review");
              e.target.value = "";
            }}
          />
        </label>
        {operation.busy && (
          <p className="text-xs text-[#6B7890]" role="status">
            Preparing document…
          </p>
        )}
        <div className="divide-y divide-[#EEF1F5]">
          {documents.map((a) => (
            <div
              key={a.id}
              className="flex flex-wrap items-center justify-between gap-2 py-2"
            >
              <button
                className="min-w-0 break-all text-left text-xs text-blue-700 underline-offset-2 hover:underline"
                onClick={() =>
                  void operation.run(async () => {
                    setSelected(await api.artifact(a.id));
                  })
                }
              >
                {a.label}
              </button>
              <div className="flex gap-2">
                {pendingDelete === a.id ? (
                  <>
                    <Button
                      size="sm"
                      disabled={operation.busy}
                      variant="danger"
                      onClick={() =>
                        void operation.run(async () => {
                          await api.removeArtifact(a.id);
                          if (selected?.id === a.id) setSelected(null);
                          setPendingDelete(null);
                        }, "Source document removed")
                      }
                    >
                      Confirm removal
                    </Button>
                    <Button size="sm" onClick={() => setPendingDelete(null)}>
                      Cancel
                    </Button>
                  </>
                ) : (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setPendingDelete(a.id)}
                  >
                    Remove
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
        <div className="flex gap-2">
          {cursor && (
            <Button size="sm" onClick={() => setCursor(undefined)}>
              First documents
            </Button>
          )}
          <Button
            size="sm"
            disabled={!history.data?.nextCursor || history.loading}
            onClick={() => setCursor(history.data?.nextCursor ?? undefined)}
          >
            Older documents
          </Button>
        </div>
        {selected && (
          <div className="space-y-2">
            <p className="break-all text-xs font-semibold">{selected.label}</p>
            {record(selected.payload).truncated === true && (
              <Notice tone="amber" title="Source text was shortened">
                Only the first 20 pages and 24,000 characters were retained.
                Review which facts are included.
              </Notice>
            )}
            <details>
              <summary className="cursor-pointer text-xs text-blue-700">
                Review extracted text
              </summary>
              <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-md bg-[#F8FAFC] p-3 text-xs">
                {string(record(selected.payload).text)}
              </pre>
            </details>
          </div>
        )}
      </Panel>
      {selected && (
        <AiTool
          key={selected.id}
          task="document"
          artifactId={selected.id}
          api={api}
          workspace={workspace}
          refresh={refresh}
        />
      )}
    </>
  );
}

function ClientLinks({ api, workspace, refresh }: Context) {
  const [now] = useState(() => Date.now());
  const [kind, setKind] = useState<"approval" | "report">("approval"),
    [draft, setDraft] = useState(""),
    [label, setLabel] = useState(""),
    [days, setDays] = useState(7),
    [url, setUrl] = useState(""),
    [revoke, setRevoke] = useState<string | null>(null),
    operation = useOperation(refresh);
  return (
    <Panel
      title="Client approval & reporting links"
      description="Create an expiring link, then copy it to your client. Anyone holding the link can access its selected content. Approval is feedback on a saved revision; the team still reviews and publishes from Content Studio."
    >
      <Failure error={operation.error} />
      <form
        className="grid gap-3 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          void operation.run(async () => {
            const result = await api.share(
              kind,
              label,
              draft || undefined,
              days,
            );
            setUrl(`${window.location.origin}${result.path}`);
          }, "Client link created");
        }}
      >
        <label className="text-xs">
          Link type
          <select
            className={`${x.input} mt-1`}
            aria-label="Link type"
            value={kind}
            onChange={(e) => {
              setKind(e.target.value as "approval" | "report");
              setUrl("");
            }}
          >
            <option value="approval">Content approval</option>
            <option value="report">Live reporting portal</option>
          </select>
        </label>
        <label className="text-xs">
          Label
          <input
            required
            maxLength={200}
            className={`${x.input} mt-1`}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="e.g. December campaign review"
          />
        </label>
        {kind === "approval" && (
          <label className="text-xs">
            Saved draft
            <select
              required
              className={`${x.input} mt-1`}
              aria-label="Saved draft"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            >
              <option value="">Choose draft</option>
              {workspace.drafts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title ?? "Untitled draft"} · revision {d.revision}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="text-xs">
          Expires in days
          <input
            type="number"
            min={1}
            max={30}
            required
            className={`${x.input} mt-1`}
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
          />
        </label>
        <div className="sm:col-span-2">
          <Button
            type="submit"
            size="sm"
            variant="primary"
            disabled={
              operation.busy || !label.trim() || (kind === "approval" && !draft)
            }
            loading={operation.busy}
          >
            Create client link
          </Button>
        </div>
      </form>
      {url && (
        <Notice
          tone="blue"
          title="Copy this link now"
          actions={
            <Button size="sm" icon={Copy} onClick={() => void copy(url)}>
              Copy link
            </Button>
          }
        >
          <p className="break-all select-all">{url}</p>
          <p className="mt-1">
            For privacy, the link cannot be recovered from history. Revoke and
            create another if needed.
          </p>
        </Notice>
      )}
      {kind === "report" && (
        <p className="text-xs leading-5 text-[#6B7890]">
          The portal shares campaign names, published post counts, pending
          review counts, approved content and aggregated CRM booked revenue.
          Lead names, contact details, internal notes and source documents stay
          private.
        </p>
      )}
      <div className="divide-y divide-[#EEF1F5]">
        {workspace.shares.map((share) => (
          <article key={share.id} className="space-y-2 py-3">
            <div className="flex flex-wrap justify-between gap-2">
              <div>
                <p className="text-[13px] font-medium">{share.label}</p>
                <p className="mt-1 text-[11px] text-[#6B7890]">
                  {share.kind} · Expires {date(share.expiresAt)}
                </p>
                {share.kind === "approval" && (
                  <p className="mt-1 text-[11px] text-[#6B7890]">
                    Review applies to draft revision{" "}
                    {share.draftRevision ?? "—"}
                    {workspace.drafts.some(
                      (draft) =>
                        draft.id === share.draftId &&
                        draft.revision !== share.draftRevision,
                    ) && (
                      <span className="ml-1 text-amber-800">
                        · Draft has changed; create a fresh review link.
                      </span>
                    )}
                  </p>
                )}
              </div>
              <Badge
                tone={
                  share.revokedAt || +new Date(share.expiresAt) < now
                    ? "neutral"
                    : share.decision === "approved"
                      ? "green"
                      : "blue"
                }
              >
                {share.revokedAt
                  ? "Revoked"
                  : +new Date(share.expiresAt) < now
                    ? "Expired"
                    : (share.decision?.replaceAll("_", " ") ?? "Active")}
              </Badge>
            </div>
            {share.decision && (
              <p className="text-xs">
                {share.reviewerName}: {share.feedback || "Decision recorded."}
              </p>
            )}
            {!share.revokedAt &&
              +new Date(share.expiresAt) > now &&
              (revoke === share.id ? (
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="danger"
                    disabled={operation.busy}
                    onClick={() =>
                      void operation.run(async () => {
                        await api.revoke(share.id);
                        setRevoke(null);
                        setUrl("");
                      }, "Link revoked")
                    }
                  >
                    Confirm revoke
                  </Button>
                  <Button size="sm" onClick={() => setRevoke(null)}>
                    Cancel
                  </Button>
                </div>
              ) : (
                <Button size="sm" onClick={() => setRevoke(share.id)}>
                  Revoke link
                </Button>
              ))}
          </article>
        ))}
      </div>
    </Panel>
  );
}

function CampaignComparison({ api, workspace }: Context) {
  const [ids, setIds] = useState<string[]>([]),
    [result, setResult] = useState<Awaited<
      ReturnType<GrowthApi["compare"]>
    > | null>(null),
    operation = useOperation();
  return (
    <Panel
      title="Campaign comparison"
      description="Compare two to four campaigns using explicit lead attribution and CRM won-deal values. Planned budgets are shown separately from measured spend."
    >
      <Failure error={operation.error} />
      <fieldset className="grid max-h-64 gap-2 overflow-auto sm:grid-cols-2">
        <legend className="mb-2 text-xs font-medium">
          Select campaigns ({ids.length}/4)
        </legend>
        {workspace.campaigns.map((c) => (
          <label key={c.id} className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={ids.includes(c.id)}
              disabled={
                operation.busy || (!ids.includes(c.id) && ids.length >= 4)
              }
              onChange={(e) => {
                setIds((current) =>
                  e.target.checked
                    ? [...current, c.id]
                    : current.filter((id) => id !== c.id),
                );
                setResult(null);
              }}
            />
            {c.name}
          </label>
        ))}
      </fieldset>
      <Button
        size="sm"
        variant="primary"
        disabled={ids.length < 2 || operation.busy}
        loading={operation.busy}
        onClick={() =>
          void operation.run(async () => {
            setResult(await api.compare(ids));
          })
        }
      >
        Compare selected campaigns
      </Button>
      {result && (
        <>
          <p className="text-xs leading-5 text-[#6B7890]">{result.note}</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[650px] text-left text-xs">
              <thead>
                <tr>
                  {[
                    "Campaign",
                    "Planned budget",
                    "Linked leads",
                    "Won deals",
                    "Booked revenue",
                    "Drafts",
                  ].map((v) => (
                    <th
                      className="border-b border-[#E4E9F0] p-3 font-semibold"
                      key={v}
                    >
                      {v}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {result.items.map((c) => (
                  <tr key={c.id}>
                    {[
                      c.name,
                      c.budget
                        ? `${c.budget.amount} ${c.budget.currency}`
                        : "Not set",
                      c.linkedLeads,
                      c.wonDeals,
                      <Money key="money" values={c.bookedRevenueByCurrency} />,
                      c.drafts,
                    ].map((v, i) => (
                      <td
                        key={i}
                        className="border-b border-[#EEF1F5] p-3 align-top"
                      >
                        {v}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-[#6B7890]">
            Ad spend, conversion rates by ad impression and cost per lead are
            unavailable until measured source data is connected.
          </p>
        </>
      )}
    </Panel>
  );
}

function Agency({ api, version }: { api: GrowthApi; version: number }) {
  const [cursor, setCursor] = useState<string | undefined>(undefined),
    loader = useCallback(
      (signal: AbortSignal) => api.agency(cursor, signal),
      [api, cursor],
    ),
    state = useLoad(loader, version),
    tenancy = useTenancyContext(),
    router = useRouter();
  return (
    <Panel
      title="Agency work queue"
      description="Pending tasks, reviews, publishing failures and buying-intent leads across clients this membership can access. Opening an item switches to its client."
    >
      <Failure error={state.error} />
      {state.loading ? (
        <Loading />
      ) : state.data?.items.length ? (
        <>
          {state.data.items.map((row) => (
            <div
              key={row.client.id}
              className="rounded-lg border border-[#E4E9F0] p-3"
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold">
                  {row.client.displayName ?? row.client.name}
                </h3>
                <Badge>{row.actions.length} actions</Badge>
              </div>
              {row.actions.length ? (
                <ActionRows
                  items={row.actions}
                  onOpen={(action) => {
                    tenancy.setClientId(row.client.id);
                    router.push(action.href);
                  }}
                />
              ) : (
                <p className="mt-2 text-xs text-[#6B7890]">
                  No actions in the recent workspace snapshot.
                </p>
              )}
            </div>
          ))}
          <div className="flex gap-2">
            {cursor && (
              <Button size="sm" onClick={() => setCursor(undefined)}>
                First page
              </Button>
            )}
            <Button
              size="sm"
              disabled={!state.data.nextCursor}
              icon={ArrowRight}
              onClick={() => setCursor(state.data?.nextCursor ?? undefined)}
            >
              Next clients
            </Button>
          </div>
        </>
      ) : (
        <EmptyState
          icon={Layers3}
          title="No accessible clients"
          description="Ask your company administrator to assign client access to this membership."
        />
      )}
    </Panel>
  );
}
