import { apiClient } from "@/lib/api/client";
import { companyScopeHeaders } from "@/lib/api/company-scope";
import type { AnalyticsDashboardData } from "@/features/admin/analytics/data/analytics-data";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const analyticsService = {
  /** A failed request is thrown to the caller so the page can show the error. */
  async getDashboard(
    companyId: string,
    clientId: string | undefined,
    rangeDays = 30,
    signal?: AbortSignal,
  ) {
    const validClientId =
      clientId && UUID_PATTERN.test(clientId) ? clientId : undefined;
    return apiClient.request<AnalyticsDashboardData>({
      method: "GET",
      path: "/analytics/dashboard",
      headers: companyScopeHeaders(
        companyId,
        validClientId ? { "x-client-id": validClientId } : {},
      ),
      query: { rangeDays },
      cache: "no-store",
      signal,
    });
  },
};
