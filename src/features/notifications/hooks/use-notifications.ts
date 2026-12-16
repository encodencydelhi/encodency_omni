"use client";

import { usePathname } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query/keys";
import { useTenancyContext } from "@/lib/api/tenancy-context";
import {
  notificationService,
  type NotificationListParams,
} from "../services/notification-service";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The Client the bell is scoped to: the Client selected in the Admin workspace, so one Client's notifications never show
 * inside another. Super Admin and account pages are not scoped (platform alerts belong to every Client).
 */
export function useNotificationClient(): string | undefined {
  const pathname = usePathname();
  const { clientId } = useTenancyContext();
  return pathname?.startsWith("/admin") && UUID.test(clientId) ? clientId : undefined;
}

export function useNotifications(params: NotificationListParams) {
  return useQuery({
    queryKey: queryKeys.notifications.list(params),
    queryFn: ({ signal }) => notificationService.list(params, signal),
  });
}

/** Feed for the topbar bell: newest unread first, capped to what fits. Polled often so new alerts pop up quickly. */
export function useUnreadNotifications() {
  const clientId = useNotificationClient();
  return useQuery({
    queryKey: queryKeys.notifications.list({ unread: true, clientId: clientId ?? "all" }),
    queryFn: ({ signal }) =>
      notificationService.list({ pageSize: 10, filters: { readState: "unread" } }, signal, clientId),
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
  });
}

/** Feed for dropdown with tab support (unread vs all) */
export function useRecentNotifications(filter: "unread" | "all" = "unread") {
  const clientId = useNotificationClient();
  return useQuery({
    queryKey: queryKeys.notifications.list({ tab: filter, clientId: clientId ?? "all" }),
    queryFn: ({ signal }) =>
      notificationService.list(
        {
          pageSize: 10,
          filters: filter === "unread" ? { readState: "unread" } : undefined,
        },
        signal,
        clientId,
      ),
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => notificationService.markRead(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all });
    },
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();
  const clientId = useNotificationClient();

  return useMutation({
    mutationFn: () => notificationService.markAllRead(clientId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all });
    },
  });
}
