"use client";

import { useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  BarChart3,
  CalendarDays,
  ChevronDown,
  Download,
  FileText,
  Globe2,
  Megaphone,
  Sparkles,
  Target,
  TrendingUp,
  Users,
} from "lucide-react";
import { ChannelLogo } from "../../shared/channel-logo";
import { ErrorState } from "@/components/shared/error-state";
import { useReportsDashboard } from "../hooks/use-reports";
import { WorkspaceReportsTab } from "./workspace-reports-tab";
import { useAdminContext } from "../../shell/admin-context";
import { cn } from "@/lib/utils/cn";
import type { ReportKpi, ReportsDashboard } from "@/types/domain/reports";
import { ReportCoverage } from "../report-coverage";

const CHANNEL_COLORS: Record<string, string> = {
  meta: "#F20C20",
  linkedin: "#805AD5",
  youtube: "#EDA000",
  whatsapp: "#42BE5B",
  x: "#1DA1F2",
  google_business: "#3186F3",
  website: "#0E9C92",
};

const statTint: Record<string, string> = {
  blue: "bg-[#EAF2FF] text-[#3186F3]",
  purple: "bg-[#F2EAFF] text-[#805AD5]",
  green: "bg-[#EAF5EF] text-[#0FA968]",
  orange: "bg-[#FFF0DC] text-[#F28C28]",
  red: "bg-[#FFEAEC] text-[#EA111B]",
  teal: "bg-[#E2F6F5] text-[#0E9C92]",
};

const chartTooltip = {
  contentStyle: {
    fontSize: 12,
    borderRadius: 6,
    border: "1px solid #DDE4ED",
    padding: "4px 8px",
  },
};

type Tab = "overview" | "channels" | "campaigns" | "leads" | "reports";

const tabs: { id: Tab; label: string; icon: typeof TrendingUp }[] = [
  { id: "overview", label: "Overview", icon: BarChart3 },
  { id: "channels", label: "Channels", icon: Globe2 },
  { id: "campaigns", label: "Campaigns", icon: Megaphone },
  { id: "leads", label: "Leads", icon: Users },
  { id: "reports", label: "Reports", icon: FileText },
];

export function ReportsPage() {
  const [rangeDays, setRangeDays] = useState(30);
  const { data, isLoading, isFetching, error, refetch } =
    useReportsDashboard(rangeDays);
  const { Clients, selectedProjectId } = useAdminContext();

  const [activeTab, setActiveTab] = useState<Tab>("overview");

  const activeClientName =
    Clients?.find((c: { id: string }) => c.id === selectedProjectId)?.name ||
    "Accessible clients";
  // A file report belongs to one client: "all" (no client picked) means there is nothing to build it for yet.
  const reportClientId =
    selectedProjectId && selectedProjectId !== "all"
      ? String(selectedProjectId)
      : null;

  if (error) {
    return <ErrorState error={error} onRetry={() => void refetch()} />;
  }

  if (isLoading || !data) {
    return (
      <div className="grid h-80 place-items-center text-[12px] text-[#172044]">
        Loading reports...
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex flex-wrap items-stretch justify-between gap-2">
        <div>
          <div className="mb-1 flex items-center gap-1 text-[12px] font-semibold text-[#172044]">
            Workspace <ChevronDown className="size-3 -rotate-90" /> Reports
          </div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-[22px] font-semibold text-[#172044]">
              Reports & Analytics
            </h1>
          </div>
          <p className="mt-0.5 text-[12px] text-[#172044]">
            Cross-channel performance, campaigns, leads, and revenue
            attribution.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="flex h-9 items-center gap-2 rounded border border-[#DDE4ED] bg-white px-3 text-xs font-semibold">
            <CalendarDays className="size-4" />
            <select
              aria-label="Reports period"
              value={rangeDays}
              onChange={(event) => setRangeDays(Number(event.target.value))}
              className="bg-transparent outline-none"
            >
              {[7, 14, 30, 60, 90].map((days) => (
                <option value={days} key={days}>
                  Last {days} days
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            disabled={isFetching}
            onClick={() => void refetch()}
            className="h-9 rounded border border-slate-200 bg-white px-3 text-xs font-semibold disabled:opacity-50"
          >
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("reports")}
            aria-label="Create or download a report"
            className="flex h-9 items-center gap-2 rounded border border-[#DDE4ED] bg-white px-3.5 text-[12px] font-semibold text-[#172044] shadow-sm hover:bg-[#FAFBFC]"
          >
            <Download className="size-4" />
            Export
          </button>
        </div>
      </div>

      <ReportCoverage data={data} />
      <p className="text-xs text-slate-500">
        Client: {activeClientName}. Use the workspace client switcher to change
        scope. Blank measurements mean not recorded.
      </p>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-6">
        {data.kpis.map((kpi, i) => (
          <KpiCard key={kpi.label} kpi={kpi} index={i} />
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-4 border-b border-[#DDE4ED] ">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "flex shrink-0 items-center gap-1.5 pb-2.5 pt-1 text-[12px] font-semibold transition-colors border-b-2 -mb-px",
                activeTab === tab.id
                  ? "border-[#EB0711] text-[#EB0711]"
                  : "border-transparent text-[#172044] hover:text-[#38444D]",
              )}
            >
              <Icon className="size-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === "overview" && <OverviewTab data={data} />}
      {activeTab === "channels" && <ChannelsTab data={data} />}
      {activeTab === "campaigns" && <CampaignsTab data={data} />}
      {activeTab === "leads" && <LeadsTab data={data} />}
      {activeTab === "reports" && (
        <WorkspaceReportsTab
          key={`${reportClientId}:${rangeDays}`}
          clientId={reportClientId}
          clientName={activeClientName}
          defaultRangeDays={rangeDays}
        />
      )}
    </div>
  );
}

/* ──────────────────── OVERVIEW TAB ──────────────────── */

function OverviewTab({
  data,
}: {
  data: NonNullable<ReturnType<typeof useReportsDashboard>["data"]>;
}) {
  return (
    <>
      <div className="grid items-stretch gap-2 lg:grid-cols-[1.3fr_0.7fr]">
        <Panel title="Performance Trend" action="15 days" className="h-[360px]">
          <div className="h-full px-2 pb-2 pt-1">
            <ResponsiveContainer>
              <AreaChart
                data={data.performanceTrend}
                margin={{ top: 6, right: 4, left: -20, bottom: 0 }}
              >
                <CartesianGrid stroke="#EDF1F7" vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 12, fill: "#172044" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 12, fill: "#172044" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip {...chartTooltip} />
                <Area
                  dataKey="reach"
                  name="Reach"
                  stroke="#3186F3"
                  fill="#3186F310"
                  strokeWidth={1.5}
                />
                <Area
                  dataKey="engagement"
                  name="Engagement"
                  stroke="#805AD5"
                  fill="transparent"
                  strokeWidth={1.5}
                />
                <Area
                  dataKey="leads"
                  name="Leads"
                  stroke="#10B981"
                  fill="transparent"
                  strokeWidth={1.5}
                />
                <Area
                  dataKey="conversions"
                  name="Conversions"
                  stroke="#F28C28"
                  fill="transparent"
                  strokeWidth={1.5}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel title="Channel Contribution" className="h-[360px]">
          <div className="divide-y divide-[#E8EDF3]">
            {data.channelPerformance.map((ch) => (
              <div
                key={ch.channel}
                className="flex items-center gap-2 px-3 py-2"
              >
                <ChannelLogo
                  channel={ch.channelLabel}
                  className="size-7 shrink-0"
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12px] font-semibold text-[#172044]">
                    {ch.channelLabel}
                  </span>
                  <span className="block text-[12px] text-[#172044]">
                    {ch.leads} leads · {reportMoney(ch.spend)} spend
                  </span>
                </span>
                <span className="text-right">
                  <span className="block text-[12px] font-bold text-[#172044]">
                    {ch.roi === null ? "ROAS not measured" : ch.roi + "x ROAS"}
                  </span>
                  <span
                    className={cn(
                      "block text-[12px] font-semibold",
                      (ch.trend ?? 0) >= 0
                        ? "text-[#00A66A]"
                        : "text-[#EA111B]",
                    )}
                  >
                    {ch.trend === null
                      ? "Change not measured"
                      : `${ch.trend >= 0 ? "↑" : "↓"} ${Math.abs(ch.trend)}%`}
                  </span>
                </span>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <div className="grid items-stretch gap-2 lg:grid-cols-[1.2fr_0.8fr]">
        <Panel title="Revenue Attribution" className="h-[320px]">
          <RevenueByChannel data={data.revenueAttribution} />
        </Panel>

        <Panel title="Pipeline Overview" className="h-[320px]">
          <div className="grid h-full grid-cols-6 items-end gap-2 px-4 pb-8 pt-4">
            {data.pipeline.map((stage, i) => {
              const colors = [
                "#3186F3",
                "#805AD5",
                "#10B981",
                "#F28C28",
                "#EB0711",
                "#0E9C92",
              ];
              return (
                <div
                  key={stage.stage}
                  className="flex h-full flex-col items-center justify-end gap-1"
                >
                  <b className="text-[12px] font-bold text-[#172044]">
                    {stage.count}
                  </b>
                  <div
                    className="w-full rounded-t-sm transition-all duration-500"
                    style={{
                      height: `${Math.min(100, stage.percentage)}%`,
                      background: colors[i % colors.length],
                    }}
                  />
                  <span className="text-center text-[10px] leading-tight font-semibold text-[#172044]">
                    {stage.stage}
                  </span>
                </div>
              );
            })}
          </div>
        </Panel>
      </div>
    </>
  );
}

/* ──────────────────── CHANNELS TAB ──────────────────── */

function ChannelsTab({
  data,
}: {
  data: NonNullable<ReturnType<typeof useReportsDashboard>["data"]>;
}) {
  return (
    <>
      <div className="grid items-stretch gap-2 lg:grid-cols-[1fr_1fr]">
        <Panel title="Channel Performance Comparison" className="h-[320px]">
          <div className="h-full px-2 pb-2 pt-1">
            <ResponsiveContainer>
              <BarChart
                data={data.channelPerformance}
                margin={{ top: 6, right: 4, left: -20, bottom: 0 }}
              >
                <CartesianGrid stroke="#EDF1F7" vertical={false} />
                <XAxis
                  dataKey="channelLabel"
                  tick={{ fontSize: 11, fill: "#172044" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 12, fill: "#172044" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip {...chartTooltip} />
                <Bar
                  dataKey="engagement"
                  name="Engagement"
                  fill="#805AD5"
                  radius={[3, 3, 0, 0]}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="leads"
                  name="Leads"
                  fill="#10B981"
                  radius={[3, 3, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel title="Lead Sources" className="h-[320px]">
          <div className="flex h-full items-center gap-2 px-3 py-3">
            <div className="relative size-[150px] shrink-0">
              <ResponsiveContainer>
                <PieChart>
                  <Pie
                    data={data.leadSources}
                    dataKey="leads"
                    nameKey="channelLabel"
                    innerRadius={42}
                    outerRadius={62}
                    strokeWidth={0}
                  >
                    {data.leadSources.map((s) => (
                      <Cell
                        key={s.channel}
                        fill={CHANNEL_COLORS[s.channel] ?? "#999"}
                      />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 grid place-items-center text-center">
                <span>
                  <b className="block text-[16px] font-bold text-[#172044]">
                    {data.leadSources
                      .reduce((a, b) => a + b.leads, 0)
                      .toLocaleString()}
                  </b>
                  <small className="text-[12px] font-semibold text-[#172044]">
                    Total Leads
                  </small>
                </span>
              </div>
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              {data.leadSources.map((s) => (
                <div
                  key={s.channel}
                  className="flex items-center gap-2 text-[12px] leading-6"
                >
                  <i
                    className="size-2.5 shrink-0 rounded-sm"
                    style={{ background: CHANNEL_COLORS[s.channel] }}
                  />
                  <span className="flex-1 whitespace-nowrap font-medium text-[#172044]">
                    {s.channelLabel}
                  </span>
                  <b className="tabular-nums text-[#172044]">{s.percentage}%</b>
                  <span className="min-w-[28px] text-right tabular-nums text-[#172044]">
                    ({s.leads})
                  </span>
                </div>
              ))}
            </div>
          </div>
        </Panel>
      </div>

      <Panel title="Top Performing Content">
        <div className="overflow-x-auto px-2">
          <table className="w-full min-w-[700px] text-left">
            <thead className="bg-[#F8FAFD] text-[12px] uppercase text-[#172044]">
              <tr>
                <th className="px-3 py-2">Content</th>
                <th className="px-3 py-2">Channel</th>
                <th className="px-3 py-2 text-right">Impressions</th>
                <th className="px-3 py-2 text-right">Engagement</th>
                <th className="px-3 py-2 text-right">Clicks</th>
                <th className="px-3 py-2">Posted</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8EDF3]">
              {data.topContent.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-8 text-center text-[12px] text-[#5E6D89]"
                  >
                    No social media content published yet. Publish posts across
                    channels to track live performance.
                  </td>
                </tr>
              ) : (
                data.topContent.map((item) => (
                  <tr key={item.id} className="text-[12px] text-[#354568]">
                    <td className="whitespace-nowrap px-3 py-2.5 font-semibold text-[#172044]">
                      {item.title}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="inline-flex items-center gap-1.5">
                        <ChannelLogo
                          channel={item.channelLabel}
                          className="size-5 shrink-0"
                        />
                        <span className="text-[12px] font-semibold text-[#354568]">
                          {item.channelLabel}
                        </span>
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      {reportNumber(item.impressions)}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      {reportNumber(item.engagement)}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      {reportNumber(item.clicks)}
                    </td>
                    <td className="px-3 py-2.5 text-[#172044]">
                      {item.postedAt
                        ? new Date(item.postedAt).toLocaleDateString("en-IN")
                        : "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel title="Channel Details">
        <div className="overflow-x-auto px-2">
          <table className="w-full min-w-[760px] text-left">
            <thead className="bg-[#F8FAFD] text-[12px] uppercase text-[#172044]">
              <tr>
                <th className="px-3 py-2">Channel</th>
                <th className="px-3 py-2 text-right">Reach</th>
                <th className="px-3 py-2 text-right">Impressions</th>
                <th className="px-3 py-2 text-right">Engagement</th>
                <th className="px-3 py-2 text-right">Eng. Rate</th>
                <th className="px-3 py-2 text-right">Clicks</th>
                <th className="px-3 py-2 text-right">Spend</th>
                <th className="px-3 py-2 text-right">ROAS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8EDF3]">
              {data.channelPerformance.map((ch) => (
                <tr key={ch.channel} className="text-[12px] text-[#354568]">
                  <td className="px-3 py-2.5">
                    <span className="inline-flex items-center gap-1.5">
                      <ChannelLogo
                        channel={ch.channelLabel}
                        className="size-5 shrink-0"
                      />
                      <span className="text-[12px] font-semibold text-[#354568]">
                        {ch.channelLabel}
                      </span>
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">
                    {reportNumber(ch.reach)}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">
                    {reportNumber(ch.impressions)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-bold tabular-nums text-[#172044]">
                    {reportNumber(ch.engagement)}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">
                    {reportPercent(ch.engagementRate)}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">
                    {reportNumber(ch.clicks)}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">
                    {reportMoney(ch.spend)}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <span
                      className={cn(
                        "font-bold tabular-nums",
                        (ch.roi ?? -1) >= 4
                          ? "text-[#078359]"
                          : (ch.roi ?? -1) >= 3
                            ? "text-[#B27818]"
                            : "text-[#D91521]",
                      )}
                    >
                      {ch.roi === null ? "—" : ch.roi + "x"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  );
}

/* ──────────────────── CAMPAIGNS TAB ──────────────────── */

function CampaignsTab({
  data,
}: {
  data: NonNullable<ReturnType<typeof useReportsDashboard>["data"]>;
}) {
  if (data.campaignReports.length === 0) {
    return (
      <Panel title="Campaign Performance">
        <div className="py-12 text-center text-[12px] text-[#5E6D89]">
          No active campaigns created yet for this client. Launch a campaign to
          see live performance, budget utilization, and ROAS.
        </div>
      </Panel>
    );
  }

  return (
    <>
      <Panel title="Campaign Performance">
        <div className="overflow-x-auto px-2">
          <table className="w-full min-w-[860px] text-left">
            <thead className="bg-[#F8FAFD] text-[12px] uppercase text-[#172044]">
              <tr>
                <th className="px-3 py-2">Campaign</th>
                <th className="px-3 py-2">Channel</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2 text-right">Budget</th>
                <th className="px-3 py-2 text-right">Spend</th>
                <th className="px-3 py-2 text-right">Leads</th>
                <th className="px-3 py-2 text-right">CPL</th>
                <th className="px-3 py-2 text-right">ROAS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8EDF3]">
              {data.campaignReports.map((c) => (
                <tr key={c.id} className="text-[12px] text-[#354568]">
                  <td className="whitespace-nowrap px-3 py-2.5 font-semibold text-[#172044]">
                    {c.name}
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="inline-flex items-center gap-1.5">
                      <ChannelLogo
                        channel={c.channelLabel}
                        className="size-5 shrink-0"
                      />
                      <span className="text-[12px] font-semibold text-[#354568]">
                        {c.channelLabel}
                      </span>
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <span
                      className={cn(
                        "inline-flex items-center rounded-sm px-1.5 py-0.5 text-[12px] font-bold",
                        c.status === "active"
                          ? "bg-[#E5F7EF] text-[#078359]"
                          : c.status === "paused"
                            ? "bg-[#FFF3DC] text-[#B27818]"
                            : "bg-[#EEF1F6] text-[#172044]",
                      )}
                    >
                      {c.status.charAt(0).toUpperCase() + c.status.slice(1)}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">
                    {reportMoney(c.budget, c.budgetCurrency)}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">
                    {reportMoney(c.spend, c.currency)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-bold tabular-nums text-[#172044]">
                    {c.leads}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">
                    {reportMoney(c.cpl, c.currency)}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <span
                      className={cn(
                        "font-bold tabular-nums",
                        (c.roas ?? -1) >= 4
                          ? "text-[#078359]"
                          : (c.roas ?? -1) >= 3
                            ? "text-[#B27818]"
                            : "text-[#D91521]",
                      )}
                    >
                      {c.roas === null ? "—" : c.roas + "x"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="grid items-stretch gap-2 lg:grid-cols-[1.2fr_0.8fr]">
        <Panel title="Revenue by Channel" className="h-[300px]">
          <RevenueByChannel data={data.revenueAttribution} />
        </Panel>

        <Panel title="Budget Utilization">
          <div className="space-y-3 p-3">
            {data.campaignReports.slice(0, 4).map((c) => {
              const pct =
                c.spend === null ||
                c.budget === null ||
                c.budget <= 0 ||
                c.currency !== c.budgetCurrency
                  ? null
                  : Math.min(100, Math.round((c.spend / c.budget) * 100));
              return (
                <div key={c.id}>
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-semibold text-[#172044]">
                      {c.name}
                    </span>
                    <span className="font-bold text-[#172044]">
                      {reportMoney(c.spend, c.currency)}{" "}
                      <span className="font-normal text-[#172044]">
                        / {reportMoney(c.budget, c.budgetCurrency)}
                      </span>
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-sm bg-[#EDF1F7]">
                    <div
                      className={cn(
                        "h-full rounded-sm transition-all duration-500",
                        (pct ?? 0) > 90
                          ? "bg-[#EB0711]"
                          : (pct ?? 0) > 70
                            ? "bg-[#F28C28]"
                            : "bg-[#10B981]",
                      )}
                      style={{ width: `${pct ?? 0}%` }}
                    />
                  </div>
                  {pct === null && (
                    <p className="mt-1 text-[10px] text-slate-500">
                      No comparable recorded spend and budget in the same
                      currency.
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </Panel>
      </div>
    </>
  );
}

/* ──────────────────── LEADS TAB ──────────────────── */

function LeadsTab({
  data,
}: {
  data: NonNullable<ReturnType<typeof useReportsDashboard>["data"]>;
}) {
  return (
    <>
      <div className="grid items-stretch gap-2 lg:grid-cols-[1fr_1fr]">
        <Panel title="Lead Sources" className="h-[320px]">
          <div className="flex h-full items-center gap-2 px-3 py-3">
            <div className="relative size-[150px] shrink-0">
              <ResponsiveContainer>
                <PieChart>
                  <Pie
                    data={data.leadSources}
                    dataKey="leads"
                    nameKey="channelLabel"
                    innerRadius={42}
                    outerRadius={62}
                    strokeWidth={0}
                  >
                    {data.leadSources.map((s) => (
                      <Cell
                        key={s.channel}
                        fill={CHANNEL_COLORS[s.channel] ?? "#999"}
                      />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 grid place-items-center text-center">
                <span>
                  <b className="block text-[16px] font-bold text-[#172044]">
                    {data.leadSources
                      .reduce((a, b) => a + b.leads, 0)
                      .toLocaleString()}
                  </b>
                  <small className="text-[12px] font-semibold text-[#172044]">
                    Total Leads
                  </small>
                </span>
              </div>
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              {data.leadSources.map((s) => (
                <div
                  key={s.channel}
                  className="flex items-center gap-2 text-[12px] leading-6"
                >
                  <i
                    className="size-2.5 shrink-0 rounded-sm"
                    style={{ background: CHANNEL_COLORS[s.channel] }}
                  />
                  <span className="flex-1 whitespace-nowrap font-medium text-[#172044]">
                    {s.channelLabel}
                  </span>
                  <b className="tabular-nums text-[#172044]">{s.percentage}%</b>
                  <span className="min-w-[28px] text-right tabular-nums text-[#172044]">
                    ({s.leads})
                  </span>
                </div>
              ))}
            </div>
          </div>
        </Panel>

        <Panel title="Pipeline Overview">
          <div className="space-y-2 p-3">
            {data.pipeline.map((stage, i) => {
              const colors = [
                "#3186F3",
                "#805AD5",
                "#10B981",
                "#F28C28",
                "#EB0711",
                "#0E9C92",
              ];
              return (
                <div key={stage.stage} className="space-y-1">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-semibold text-[#172044]">
                      {stage.stage}
                    </span>
                    <span className="font-bold text-[#172044]">
                      {stage.count}{" "}
                      <span className="font-normal text-[#172044]">
                        ({stage.percentage}%)
                      </span>
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-sm bg-[#EDF1F7]">
                    <div
                      className="h-full rounded-sm transition-all duration-500"
                      style={{
                        width: `${Math.min(100, stage.percentage)}%`,
                        background: colors[i % colors.length],
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>
      </div>

      <Panel title="Leads by Channel">
        <div className="overflow-x-auto px-2">
          <table className="w-full min-w-[600px] text-left">
            <thead className="bg-[#F8FAFD] text-[12px] uppercase text-[#172044]">
              <tr>
                <th className="px-3 py-2">Channel</th>
                <th className="px-3 py-2 text-right">Leads</th>
                <th className="px-3 py-2 text-right">Share</th>
                <th className="px-3 py-2 text-right">Conv. Rate</th>
                <th className="px-3 py-2">Bar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8EDF3]">
              {data.leadSources.map((s) => (
                <tr key={s.channel} className="text-[12px] text-[#354568]">
                  <td className="px-3 py-2.5">
                    <span className="inline-flex items-center gap-1.5">
                      <ChannelLogo
                        channel={s.channelLabel}
                        className="size-5 shrink-0"
                      />
                      <span className="text-[12px] font-semibold text-[#354568]">
                        {s.channelLabel}
                      </span>
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right font-bold tabular-nums text-[#172044]">
                    {s.leads}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">
                    {s.percentage}%
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">
                    {s.conversionRate}%
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="h-1.5 overflow-hidden rounded-sm bg-[#EDF1F7]">
                      <div
                        className="h-full rounded-sm"
                        style={{
                          width: `${s.percentage}%`,
                          background: CHANNEL_COLORS[s.channel],
                        }}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  );
}

/* ──────────────────── SHARED COMPONENTS ──────────────────── */

function KpiCard({ kpi, index }: { kpi: ReportKpi; index: number }) {
  const icons: Array<typeof TrendingUp> = [
    TrendingUp,
    Users,
    Target,
    BarChart3,
    TrendingUp,
    Sparkles,
  ];
  const colors = ["blue", "purple", "green", "red", "blue", "teal"] as const;
  const Icon = icons[index % icons.length] ?? TrendingUp;
  const color = colors[index % colors.length] ?? "blue";

  const change = kpi.delta?.changePercent ?? 0;
  const hasDelta = kpi.delta !== undefined && kpi.delta !== null;

  return (
    <div className="flex flex-col justify-between rounded-sm border border-[#DDE4ED] bg-white p-3 shadow-xs transition-all hover:shadow-md hover:border-[#CBD5E1]">
      <div className="flex items-center justify-between gap-1">
        <p className="text-[12px] font-medium text-[#475569] truncate">
          {kpi.label}
        </p>
        <span
          className={cn(
            "grid size-7 shrink-0 place-items-center rounded-sm",
            statTint[color],
          )}
        >
          <Icon className="size-3.5" />
        </span>
      </div>
      <div className="my-1.5 flex items-baseline gap-2">
        <b className="text-[20px] font-bold tracking-tight text-[#101A3D]">
          {kpi.value}
        </b>
        {hasDelta &&
          (change > 0 ? (
            <span className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] font-semibold bg-[#E5F7EF] text-[#078359]">
              ↑ +{change}%
            </span>
          ) : change < 0 ? (
            <span className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] font-semibold bg-[#FFE8EA] text-[#D91521]">
              ↓ {change}%
            </span>
          ) : (
            <span className="inline-flex items-center rounded px-1.5 py-0.5 text-[11px] font-medium bg-[#F1F5F9] text-[#64748B]">
              0%
            </span>
          ))}
      </div>
      <p
        className="text-[11.5px] text-[#64748B] leading-tight"
        title={kpi.hint}
      >
        {kpi.hint}
      </p>
    </div>
  );
}

function Panel({
  title,
  action,
  children,
  className,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "flex flex-col overflow-hidden rounded-sm border border-[#DDE4ED] bg-white shadow-sm",
        className,
      )}
    >
      <header className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-[#E8EDF3] px-3">
        <h2 className="truncate text-[12px] font-semibold text-[#172044]">
          {title}
        </h2>
        {action && (
          <div className="flex shrink-0 items-center gap-1 text-[12px] font-semibold text-[#172044]">
            {action}
          </div>
        )}
      </header>
      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">
        {children}
      </div>
    </section>
  );
}
function reportNumber(value: number | null | undefined) {
  return value === null || value === undefined
    ? "—"
    : value.toLocaleString("en-IN", { maximumFractionDigits: 2 });
}
function reportPercent(value: number | null | undefined) {
  return value === null || value === undefined ? "—" : value + "%";
}
function reportMoney(
  value: number | null | undefined,
  currency?: string | null,
) {
  if (value === null || value === undefined) return "Not recorded";
  return (currency || "Currency not recorded") + " " + reportNumber(value);
}
function RevenueByChannel({
  data,
}: {
  data: ReportsDashboard["revenueAttribution"];
}) {
  const currencies = [
      ...new Set(data.map((row) => row.currency || "UNSPECIFIED")),
    ],
    [choice, setChoice] = useState("");
  const currency = currencies.includes(choice) ? choice : currencies[0],
    rows = data.filter((row) => (row.currency || "UNSPECIFIED") === currency);
  return (
    <div className="flex h-full min-h-0 flex-col px-3 pb-3">
      {currencies.length > 0 ? (
        <>
          <label className="mb-2 text-[11px] text-slate-500">
            Recorded currency{" "}
            <select
              aria-label="Revenue chart currency"
              value={currency}
              onChange={(event) => setChoice(event.target.value)}
              className="ml-2 rounded border border-slate-200 px-2 py-1"
            >
              {currencies.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <div className="min-h-[180px] flex-1">
            <ResponsiveContainer>
              <BarChart
                data={rows}
                layout="vertical"
                margin={{ top: 6, right: 4, left: 15, bottom: 0 }}
              >
                <CartesianGrid stroke="#EDF1F7" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="channelLabel"
                  tick={{ fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  width={125}
                />
                <Tooltip {...chartTooltip} />
                <Bar
                  dataKey="revenue"
                  name="Booked won-deal value"
                  fill="#10B981"
                  radius={[0, 3, 3, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </>
      ) : (
        <p className="grid h-full place-items-center px-4 text-center text-xs text-slate-500">
          No recorded won-deal values in this period. Attribution uses explicit
          lead/deal links; currencies are kept separate.
        </p>
      )}
    </div>
  );
}
