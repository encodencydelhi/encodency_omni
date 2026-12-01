"use client";

import { useQuery } from "@tanstack/react-query";
import { reportsService } from "@/services/admin/reports.service";
import { useTenancyContext } from "@/lib/api/tenancy-context";
import { useAuth } from "@/features/auth/components/auth-provider";
import { reportingQueryKey } from "../reporting-query";

export function useReportsDashboard(rangeDays = 30) {
  const { companyId, clientId, isReady } = useTenancyContext();
  const { user } = useAuth();
  return useQuery({
    queryKey: reportingQueryKey(
      "reports",
      user?.id,
      companyId,
      clientId,
      rangeDays,
    ),
    queryFn: ({ signal }) =>
      reportsService.getDashboard(companyId, clientId, rangeDays, signal),
    enabled: isReady && Boolean(companyId && user?.id),
    staleTime: 0,
  });
}
