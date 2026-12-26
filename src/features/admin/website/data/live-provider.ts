import { apiClient } from '@/lib/api/client';
import { companyScopeHeaders } from '@/lib/api/company-scope';
import { getStoredClientId, getStoredCompanyId } from '@/lib/api/tenancy-storage';
import { env } from '@/config/env';
import type { GenerateReportInput, IntegrationKey, IssueStatus, ReportScheduleInput, ScanStartOptions, ScanType, SearchPeriod, SheetsDataset, TrackingSettings, WebsiteDataProvider, WebsiteSettings } from './types';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function getStoredClientIdSafe(): string {
  if (typeof localStorage === 'undefined') return getStoredClientId() ?? '';
  return localStorage.getItem('omni_active_client_id') ?? getStoredClientId() ?? '';
}

function headers(clientId: string) {
  const targetId = clientId && UUID_PATTERN.test(clientId) ? clientId : getStoredClientIdSafe();
  const companyId = getStoredCompanyId();
  const h: Record<string, string> = {};
  if (companyId && UUID_PATTERN.test(companyId)) {
    h['x-company-id'] = companyId;
  }
  if (targetId && UUID_PATTERN.test(targetId)) {
    h['x-client-id'] = targetId;
  }
  return h;
}

export interface BrandEntity {
  id: string;
  name: string;
  types: string[];
  description: string | null;
  url: string | null;
  wikipediaUrl: string | null;
  summary: string | null;
  imageUrl: string | null;
  score: number;
}

export interface BrandPresence {
  status: 'matched' | 'possible' | 'not_found' | 'unavailable';
  query: string;
  websiteHost: string | null;
  checkedAt: string;
  entity: BrandEntity | null;
  others: BrandEntity[];
  failure: { code: string; message: string } | null;
  cached: boolean;
}

/** GET /website/brand-presence: does Google's Knowledge Graph know the client as a business? `refresh` re-checks now. */
export function fetchBrandPresence(clientId: string, refresh = false): Promise<BrandPresence> {
  return apiClient.request<BrandPresence>({
    method: 'GET',
    path: '/website/brand-presence',
    headers: headers(clientId),
    query: refresh ? { refresh: '1' } : undefined,
  });
}

export interface BusinessResearch {
  query: string;
  checkedAt: string;
  cached: boolean;
  brands: { status: 'ok' | 'unavailable'; items: BrandEntity[]; failure: { code: string; message: string } | null };
}

/** GET /website/research: any brand or company name, from Google's Knowledge Graph. */
export function fetchBusinessResearch(clientId: string, q: string): Promise<BusinessResearch> {
  return apiClient.request<BusinessResearch>({ method: 'GET', path: '/website/research', headers: headers(clientId), query: { q } });
}

function get<T>(clientId: string, section: string, query?: Record<string, string>) {
  return apiClient.request<T>({
    method: 'GET',
    path: `/website/${section}`,
    headers: headers(clientId),
    query,
  });
}

export class LiveWebsiteProvider implements WebsiteDataProvider {
  readonly id = 'live' as const;

  getTarget: WebsiteDataProvider['getTarget'] = (id: string) => get(id, 'target');
  getCapabilities: WebsiteDataProvider['getCapabilities'] = (id: string) => get(id, 'capabilities');
  getSummary: WebsiteDataProvider['getSummary'] = (id: string) => get(id, 'summary');
  getTrend: WebsiteDataProvider['getTrend'] = (id: string, days: 7 | 30 | 90) => get(id, 'trend', { days: String(days) });
  getTechnologies: WebsiteDataProvider['getTechnologies'] = (id: string) => get(id, 'technologies');
  getScans: WebsiteDataProvider['getScans'] = (id: string) => get(id, 'scans');
  getPages: WebsiteDataProvider['getPages'] = (id: string) => get(id, 'pages');
  getPageAudit: WebsiteDataProvider['getPageAudit'] = (id: string, pageId: string) => get(id, `pages/${encodeURIComponent(pageId)}`);
  getIssues: WebsiteDataProvider['getIssues'] = (id: string) => get(id, 'issues');

  getFixGuide: WebsiteDataProvider['getFixGuide'] = (guideId: string) => {
    const companyId = getStoredCompanyId();
    const clientId = getStoredClientIdSafe();
    const h: Record<string, string> = {};
    if (companyId) h['x-company-id'] = companyId;
    if (clientId) h['x-client-id'] = clientId;
    return apiClient.request({
      method: 'GET',
      path: `/website/fix-guides/${encodeURIComponent(guideId)}`,
      headers: h,
    });
  };

  getSeo: WebsiteDataProvider['getSeo'] = (id: string) => get(id, 'seo');
  getPerformance: WebsiteDataProvider['getPerformance'] = (id: string) => get(id, 'performance');
  getAnalytics: WebsiteDataProvider['getAnalytics'] = (id: string, period: string) => get(id, 'analytics', { period });
  getForms: WebsiteDataProvider['getForms'] = (id: string) => get(id, 'forms');
  getMonitoring: WebsiteDataProvider['getMonitoring'] = (id: string) => get(id, 'monitoring');
  getSettings: WebsiteDataProvider['getSettings'] = (id: string) => get(id, 'settings');
  getKeywordResearch: WebsiteDataProvider['getKeywordResearch'] = (id: string, period: SearchPeriod = '28d') => get(id, 'keyword-research', { period });
  getSearchConsole: WebsiteDataProvider['getSearchConsole'] = (id: string, period: SearchPeriod, refresh = false) => get(id, 'search-console', refresh ? { period, refresh: '1' } : { period });
  getSearchQueryDetail: WebsiteDataProvider['getSearchQueryDetail'] = (id: string, query: string, period: SearchPeriod) => get(id, 'search-console/query', { q: query, period });
  getCompetitorAnalysis: WebsiteDataProvider['getCompetitorAnalysis'] = (id: string) => get(id, 'competitor-analysis');
  addCompetitor: WebsiteDataProvider['addCompetitor'] = (id: string, url: string) => apiClient.request({ method: 'POST', path: '/website/competitors', headers: headers(id), body: { url } });
  analyzeCompetitor: WebsiteDataProvider['analyzeCompetitor'] = (id: string, competitorId: string) => apiClient.request({ method: 'POST', path: `/website/competitors/${encodeURIComponent(competitorId)}/analyze`, headers: headers(id), body: {} });
  analyzeCompetitorWithAi: WebsiteDataProvider['analyzeCompetitorWithAi'] = (id: string, competitorId: string) => apiClient.request({ method: 'POST', path: `/website/competitors/${encodeURIComponent(competitorId)}/ai`, headers: headers(id), body: {} });
  deleteCompetitor: WebsiteDataProvider['deleteCompetitor'] = (id: string, competitorId: string) => apiClient.request({ method: 'DELETE', path: `/website/competitors/${encodeURIComponent(competitorId)}`, headers: headers(id) });
  getTracking: WebsiteDataProvider['getTracking'] = (id: string, period: string) => get(id, 'tracking', { period });
  getTrackingSnippet: WebsiteDataProvider['getTrackingSnippet'] = (id: string) => get(id, 'tracking/snippet');
  verifyTracking: WebsiteDataProvider['verifyTracking'] = (id: string) => apiClient.request({ method: 'POST', path: '/website/tracking/verify', headers: headers(id), body: {} });
  updateTrackingSettings: WebsiteDataProvider['updateTrackingSettings'] = (id: string, settings: Partial<TrackingSettings>) =>
    apiClient.request({ method: 'PATCH', path: '/website/tracking/settings', headers: headers(id), body: settings });
  getBacklinkAnalysis: WebsiteDataProvider['getBacklinkAnalysis'] = (id: string) => get(id, 'backlink-analysis');
  getRankTracking: WebsiteDataProvider['getRankTracking'] = (id: string, period: SearchPeriod = '28d') => get(id, 'rank-tracking', { period });
  getSheets: WebsiteDataProvider['getSheets'] = (id: string) => get(id, 'sheets');
  connectSheets: WebsiteDataProvider['connectSheets'] = (id: string, url: string) => apiClient.request({ method: 'PUT', path: '/website/sheets', headers: headers(id), body: { url } });
  disconnectSheets: WebsiteDataProvider['disconnectSheets'] = (id: string) => apiClient.request({ method: 'DELETE', path: '/website/sheets', headers: headers(id) });
  exportToSheets: WebsiteDataProvider['exportToSheets'] = (id: string, dataset: SheetsDataset, period: SearchPeriod) => apiClient.request({ method: 'POST', path: '/website/sheets/export', headers: headers(id), body: { dataset, period } });
  getCrawlLimits: WebsiteDataProvider['getCrawlLimits'] = (id: string) => get(id, 'crawl-limits');
  getPagePerformance: WebsiteDataProvider['getPagePerformance'] = (id: string, pageId: string) => get(id, `pages/${encodeURIComponent(pageId)}/performance`);
  getPageSearch: WebsiteDataProvider['getPageSearch'] = (id: string, pageId: string, refresh = false) =>
    get(id, `pages/${encodeURIComponent(pageId)}/search`, refresh ? { refresh: 'true' } : undefined);
  getPageInspection: WebsiteDataProvider['getPageInspection'] = (id: string, pageId: string) => get(id, `pages/${encodeURIComponent(pageId)}/inspection`);
  inspectPage: WebsiteDataProvider['inspectPage'] = (id: string, pageId: string) =>
    apiClient.request({ method: 'POST', path: `/website/pages/${encodeURIComponent(pageId)}/inspect`, headers: headers(id), body: {} });
  getPageHistory: WebsiteDataProvider['getPageHistory'] = (id: string, pageId: string) => get(id, `pages/${encodeURIComponent(pageId)}/history`);

  startScan: WebsiteDataProvider['startScan'] = (id: string, type: ScanType, pageId?: string, options?: ScanStartOptions) =>
    apiClient.request({
      method: 'POST',
      path: '/website/scans/start',
      headers: headers(id),
      body: { type, pageId, ...(options ?? {}) },
    });

  getReportMeta: WebsiteDataProvider['getReportMeta'] = (id: string) => get(id, 'reports/meta');
  listReports: WebsiteDataProvider['listReports'] = (id: string) => get(id, 'reports');
  getReport: WebsiteDataProvider['getReport'] = (id: string, reportId: string) => get(id, `reports/${encodeURIComponent(reportId)}`);
  generateReport: WebsiteDataProvider['generateReport'] = (id: string, input: GenerateReportInput) =>
    apiClient.request({ method: 'POST', path: '/website/reports', headers: headers(id), body: input });
  cancelReport: WebsiteDataProvider['cancelReport'] = (id: string, reportId: string) =>
    apiClient.request({ method: 'POST', path: `/website/reports/${encodeURIComponent(reportId)}/cancel`, headers: headers(id), body: {} });
  deleteReport: WebsiteDataProvider['deleteReport'] = (id: string, reportId: string) =>
    apiClient.request({ method: 'DELETE', path: `/website/reports/${encodeURIComponent(reportId)}`, headers: headers(id) });
  listReportSchedules: WebsiteDataProvider['listReportSchedules'] = (id: string) => get(id, 'reports/schedules');
  saveReportSchedule: WebsiteDataProvider['saveReportSchedule'] = (id: string, input: ReportScheduleInput, scheduleId?: string) =>
    apiClient.request({
      method: scheduleId ? 'PUT' : 'POST',
      path: scheduleId ? `/website/reports/schedules/${encodeURIComponent(scheduleId)}` : '/website/reports/schedules',
      headers: headers(id),
      body: input,
    });
  deleteReportSchedule: WebsiteDataProvider['deleteReportSchedule'] = (id: string, scheduleId: string) =>
    apiClient.request({ method: 'DELETE', path: `/website/reports/schedules/${encodeURIComponent(scheduleId)}`, headers: headers(id) });
  /** The file is private: it is fetched with the session cookie and handed to the browser as a blob, never as a public URL. */
  downloadReport: WebsiteDataProvider['downloadReport'] = async (id: string, reportId: string) => {
    const response = await fetch(`${env.apiBaseUrl}/website/reports/${encodeURIComponent(reportId)}/download`, {
      credentials: 'include',
      headers: { 'ngrok-skip-browser-warning': 'true', ...headers(id) },
    });
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { message?: string | string[] };
      throw new Error(Array.isArray(body.message) ? body.message.join(' ') : body.message ?? 'The report could not be downloaded.');
    }
    const disposition = response.headers.get('content-disposition') ?? '';
    const fileName = /filename="([^"]+)"/.exec(disposition)?.[1] ?? `report-${reportId}`;
    return { blob: await response.blob(), fileName };
  };
  getMonitoringOverview: WebsiteDataProvider['getMonitoringOverview'] = (id: string) => get(id, 'monitoring/overview');
  sendTestAlert: WebsiteDataProvider['sendTestAlert'] = (id: string) => apiClient.request({ method: 'POST', path: '/website/monitoring/test-alert', headers: headers(id), body: {} });
  getAiStatus: WebsiteDataProvider['getAiStatus'] = (id: string) => get(id, 'ai/status');
  getAiSummary: WebsiteDataProvider['getAiSummary'] = (id: string) => get(id, 'ai/summary');
  getPageAi: WebsiteDataProvider['getPageAi'] = (id: string, pageId: string) => get(id, `pages/${encodeURIComponent(pageId)}/ai`);
  setAiRecommendationStatus: WebsiteDataProvider['setAiRecommendationStatus'] = (id: string, recId: string, status: string) =>
    apiClient.request({ method: 'POST', path: `/website/ai/recommendations/${encodeURIComponent(recId)}/status`, headers: headers(id), body: { status } });

  cancelScan: WebsiteDataProvider['cancelScan'] = (id: string, scanId: string) =>
    apiClient.request({
      method: 'POST',
      path: `/website/scans/${encodeURIComponent(scanId)}/cancel`,
      headers: headers(id),
    });

  getScanProgress: WebsiteDataProvider['getScanProgress'] = (id: string, scanId: string) =>
    apiClient.request({
      method: 'GET',
      path: `/website/scans/${encodeURIComponent(scanId)}/progress`,
      headers: headers(id),
    });

  saveSettings: WebsiteDataProvider['saveSettings'] = (id: string, settings: WebsiteSettings) =>
    apiClient.request<WebsiteSettings>({
      method: 'PUT',
      path: '/website/settings/current',
      headers: headers(id),
      body: { settings },
    });

  setIssueStatus: WebsiteDataProvider['setIssueStatus'] = (id: string, issueId: string, status: IssueStatus) =>
    apiClient.request({
      method: 'PATCH',
      path: `/website/issues/${encodeURIComponent(issueId)}`,
      headers: headers(id),
      body: { status },
    });

  connectIntegration: WebsiteDataProvider['connectIntegration'] = (id: string, key: IntegrationKey, property: string) =>
    apiClient.request({
      method: 'PATCH',
      path: '/website/integrations/current',
      headers: headers(id),
      body: { key, property, connected: true },
    });

  disconnectIntegration: WebsiteDataProvider['disconnectIntegration'] = (id: string, key: IntegrationKey) =>
    apiClient.request({
      method: 'PATCH',
      path: '/website/integrations/current',
      headers: headers(id),
      body: { key, connected: false },
    });

  archiveMonitoring: WebsiteDataProvider['archiveMonitoring'] = async (id: string, archived: boolean) => {
    const current = await this.getSettings(id);
    return this.saveSettings(id, { ...current, monitoringArchived: archived });
  };
}
