export function reportingQueryKey(
  kind: "analytics" | "reports",
  userId: string | undefined,
  companyId: string,
  clientId: string | undefined,
  rangeDays: number,
) {
  return [
    "admin",
    kind,
    "dashboard",
    userId,
    companyId,
    clientId || "accessible",
    rangeDays,
  ] as const;
}
