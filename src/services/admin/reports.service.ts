import { apiClient } from "@/lib/api/client";
import type { ReportsDashboard } from "@/types/domain/reports";
import { companyScopeHeaders } from "@/lib/api/company-scope";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const reportsService = {
  /**
   * `GET /reports/dashboard`. A failed request is thrown to the caller so the page can show the
   * error; it is never replaced with bundled sample data.
   */
  async getDashboard(
    companyId: string,
    clientId: string | undefined,
    rangeDays = 30,
    signal?: AbortSignal,
  ): Promise<ReportsDashboard> {
    const validClientId =
      clientId && UUID_PATTERN.test(clientId) ? clientId : undefined;
    return apiClient.request<ReportsDashboard>({
      method: "GET",
      path: "/reports/dashboard",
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
