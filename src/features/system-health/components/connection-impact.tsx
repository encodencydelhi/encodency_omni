"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/components/auth-provider";
import { apiClient } from "@/lib/api/client";
import { Button, Card } from "@/features/admin/x/components/ui";
interface ImpactConnection {
  id: string;
  provider: string;
  status: string;
  companyId: string;
  companyName: string;
  clientId: string;
  clientName: string;
  pendingPosts?: number;
  pendingMessages?: number;
}
interface ImpactReport {
  generatedAt: string;
  connections: ImpactConnection[];
  whatsapp: ImpactConnection[];
  failures: {
    id: string;
    companyId: string;
    clientId: string;
    channel: string;
    failureCode: string | null;
  }[];
  totals: { failedPosts: number; unknownPosts: number };
  hasMore: { connections: boolean; whatsapp: boolean; failures: boolean };
  note: string;
}
export function ConnectionImpact() {
  const { user } = useAuth();
  const q = useQuery({
    queryKey: ["growth-connection-impact", user?.id, user?.role],
    queryFn: ({ signal }) =>
      apiClient.request<ImpactReport>({
        method: "GET",
        path: "/super-admin/growth-impact",
        signal,
        cache: "no-store",
      }),
    enabled: Boolean(user?.id),
  });
  return (
    <Card className="my-4 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b p-5">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Connection impact
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Affected clients and pending work derived from stored connection
            evidence.
          </p>
        </div>
        <Button
          size="sm"
          disabled={q.isFetching}
          onClick={() => void q.refetch()}
        >
          Refresh impact
        </Button>
      </div>
      {q.isError ? (
        <p role="alert" className="p-5 text-sm text-red-700">
          {q.error instanceof Error
            ? q.error.message
            : "Impact could not load."}
        </p>
      ) : q.isPending ? (
        <p className="p-5 text-sm text-slate-500">
          Loading connection evidence…
        </p>
      ) : (
        q.data && (
          <>
            <div className="grid gap-3 p-5 sm:grid-cols-3">
              {[
                [
                  "Connection/client rows",
                  q.data.connections.length + q.data.whatsapp.length,
                ],
                ["Failed publishing records", q.data.totals.failedPosts],
                ["Unknown publishing outcomes", q.data.totals.unknownPosts],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="rounded-xl border border-slate-200 p-4"
                >
                  <p className="text-xs text-slate-500">{label}</p>
                  <p className="mt-2 text-2xl font-semibold">{value}</p>
                </div>
              ))}
            </div>
            <div className="overflow-x-auto px-5">
              <table className="w-full min-w-[750px] text-left text-xs">
                <thead>
                  <tr className="border-b text-slate-500">
                    <th className="py-2">Company / client</th>
                    <th>Provider</th>
                    <th>Recorded state</th>
                    <th>Pending work</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {[...q.data.connections, ...q.data.whatsapp].map((row) => (
                    <tr className="border-b" key={row.id + row.clientId}>
                      <td className="py-3">
                        <p className="font-medium">{row.companyName}</p>
                        <p className="mt-1 text-slate-500">{row.clientName}</p>
                      </td>
                      <td>{row.provider}</td>
                      <td>{row.status}</td>
                      <td>
                        {row.pendingPosts ?? row.pendingMessages ?? 0}{" "}
                        {row.provider === "WHATSAPP" ? "messages" : "posts"}
                      </td>
                      <td>
                        <a
                          className="text-blue-600 underline"
                          href={
                            row.provider === "WHATSAPP"
                              ? `/super-admin/companies/${row.companyId}`
                              : `/super-admin/integrations/connections/${row.id}`
                          }
                        >
                          Inspect connection
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!q.data.connections.length && !q.data.whatsapp.length && (
                <p className="py-5 text-sm text-slate-500">
                  No mapped clients currently match the stored connection
                  attention rules.
                </p>
              )}
            </div>
            {Object.values(q.data.hasMore).some(Boolean) && (
              <p className="px-5 pt-3 text-xs text-amber-700">
                This preview is bounded to 100 connection/client rows per source
                and 50 publishing failures. Open source modules for complete
                records.
              </p>
            )}
            <p className="p-5 text-xs leading-5 text-slate-500">
              {q.data.note} Updated{" "}
              {new Date(q.data.generatedAt).toLocaleString("en-IN")}.
            </p>
            <div className="flex flex-wrap gap-3 border-t px-5 py-3 text-xs text-blue-600">
              <a href="/super-admin/integrations">Open integrations</a>
              <a href="/super-admin/jobs">Inspect workers and jobs</a>
              <Link href="/super-admin/system-health/incidents">
                Manage incidents
              </Link>
            </div>
          </>
        )
      )}
    </Card>
  );
}
