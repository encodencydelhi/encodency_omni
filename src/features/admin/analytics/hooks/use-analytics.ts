"use client";

import { useQuery } from "@tanstack/react-query";
import { analyticsService } from "@/services/admin/analytics.service";
import { useTenancyContext } from "@/lib/api/tenancy-context";
import { useAuth } from "@/features/auth/components/auth-provider";
import { reportingQueryKey } from "../../reports/reporting-query";

export function useAnalyticsDashboard(rangeDays = 30) {
  const { companyId, clientId, isReady } = useTenancyContext();
  const { user } = useAuth();
  return useQuery({
    queryKey: reportingQueryKey(
      "analytics",
      user?.id,
      companyId,
      clientId,
      rangeDays,
    ),
    queryFn: ({ signal }) =>
      analyticsService.getDashboard(companyId, clientId, rangeDays, signal),
    enabled: isReady && Boolean(companyId && user?.id),
    staleTime: 0,
  });
}
