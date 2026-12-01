"use client";

import { useState } from "react";
import { BarChart3, Radio, Megaphone, Search, Target, Bot } from "lucide-react";
import { ErrorState } from "@/components/shared/error-state";
import { ReportCoverage } from "../../reports/report-coverage";
import { cn } from "@/lib/utils/cn";
import type { AnalyticsDashboardData } from "../data/analytics-data";
import { useAnalyticsDashboard } from "../hooks/use-analytics";
import { OverviewTab } from "./overview-tab";
import { ChannelsTab } from "./channels-tab";
import { CampaignsTab } from "./campaigns-tab";
import { SeoTab } from "./seo-tab";
import { CrmTab } from "./crm-tab";
import { AutomationTab } from "./automation-tab";

const tabs = [
  { key: "overview", label: "Overview", icon: BarChart3 },
  { key: "channels", label: "Channels", icon: Radio },
  { key: "campaigns", label: "Campaigns", icon: Megaphone },
  { key: "seo", label: "SEO", icon: Search },
  { key: "crm", label: "CRM", icon: Target },
  { key: "automation", label: "Automation", icon: Bot },
] as const;

type TabKey = (typeof tabs)[number]["key"];

const emptyAnalyticsData: AnalyticsDashboardData = {
  overview: {
    kpis: [],
    trend: [],
    channels: [],
    topCampaigns: [],
    activity: [],
  },
  channels: {
    meta: { kpis: [], trend: [], topContent: [] },
    youtube: { kpis: [], trend: [], topContent: [] },
    x: { kpis: [], trend: [], topContent: [] },
    whatsapp: { kpis: [], trend: [], topContent: [] },
    gmb: { kpis: [], trend: [], topContent: [] },
    website: { kpis: [], trend: [], topContent: [] },
  },
  campaigns: {
    summary: [],
    list: [],
    spendTrend: [],
    channelRoi: [],
    funnel: [],
  },
  seo: {
    kpis: [],
    keywords: [],
    trend: [],
    technical: { issues: [], score: null },
    topPages: [],
  },
  crm: {
    pipeline: [],
    sources: [],
    leadsTrend: [],
    recentLeads: [],
    team: [],
  },
  automation: {
    kpis: [],
    successTrend: [],
    workflows: [],
    runs: [],
    queues: [],
  },
};

export function AnalyticsPage() {
  const [activeTab, setActiveTab] = useState<TabKey>("overview");
  const [rangeDays, setRangeDays] = useState(30);
  const { data, isLoading, isFetching, error, refetch } =
    useAnalyticsDashboard(rangeDays);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Analytics</h1>
          <p className="mt-1 text-xs text-slate-500">
            Recorded activity for the selected client or accessible clients.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-xs text-slate-500">
            Period{" "}
            <select
              aria-label="Analytics period"
              className="ml-2 rounded border border-slate-200 bg-white px-2 py-2 text-xs"
              value={rangeDays}
              onChange={(event) => setRangeDays(Number(event.target.value))}
            >
              {[7, 14, 30, 60, 90].map((days) => (
                <option key={days} value={days}>
                  Last {days} days
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            disabled={isFetching}
            onClick={() => void refetch()}
            className="rounded border border-slate-200 px-3 py-2 text-xs font-semibold disabled:opacity-50"
          >
            Refresh
          </button>
        </div>
      </div>
      {error ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : isLoading || !data ? (
        <div
          role="status"
          className="grid h-64 place-items-center text-xs text-slate-500"
        >
          Loading recorded analytics…
        </div>
      ) : (
        <>
          <ReportCoverage data={data} />
          <nav
            className="flex flex-wrap gap-1 rounded-sm border border-[#DDE4ED] bg-white p-1 shadow-xs"
            aria-label="Analytics sections"
            role="tablist"
          >
            {tabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={cn(
                  "flex cursor-pointer items-center gap-2 rounded-sm px-3 py-2 text-xs font-semibold transition-colors",
                  activeTab === tab.key
                    ? "bg-[#FFF0F1] text-[#EB0711]"
                    : "text-[#5E6D89] hover:bg-slate-50",
                )}
              >
                <tab.icon className="size-4" />
                {tab.label}
              </button>
            ))}
          </nav>
          <div role="tabpanel">
            {activeTab === "overview" && (
              <OverviewTab
                data={data.overview ?? emptyAnalyticsData.overview}
              />
            )}
            {activeTab === "channels" && (
              <ChannelsTab
                data={data.channels ?? emptyAnalyticsData.channels}
              />
            )}
            {activeTab === "campaigns" && (
              <CampaignsTab
                data={data.campaigns ?? emptyAnalyticsData.campaigns}
              />
            )}
            {activeTab === "seo" && (
              <SeoTab data={data.seo ?? emptyAnalyticsData.seo} />
            )}
            {activeTab === "crm" && (
              <CrmTab data={data.crm ?? emptyAnalyticsData.crm} />
            )}
            {activeTab === "automation" && (
              <AutomationTab
                data={data.automation ?? emptyAnalyticsData.automation}
              />
            )}
          </div>
        </>
      )}
    </div>
  );
}
