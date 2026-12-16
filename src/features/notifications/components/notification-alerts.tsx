"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { desktopAlert, playBeep } from "@/lib/alerts/alert-sound";
import { setTitleCount } from "@/lib/alerts/title-badge";
import { useMarkNotificationRead, useUnreadNotifications } from "../hooks/use-notifications";

const MAX_POPUPS = 3;

/**
 * New bell notifications pop up at the bottom right with a beep (if sound is on) and, when the tab is in the background,
 * a desktop alert. A popup closes by itself once its notification is read anywhere, including "Mark all read".
 * The unread count also shows in the tab title.
 */
export function NotificationAlerts() {
  const router = useRouter();
  const pathname = usePathname();
  const unread = useUnreadNotifications();
  const markRead = useMarkNotificationRead();
  const items = unread.data?.data;
  const total = unread.data?.pagination.total ?? 0;
  // "id@createdAt": a notification that is updated with a newer message (e.g. "3 new messages") alerts again.
  const known = useRef<Set<string> | null>(null);
  const shown = useRef(new Set<string>());

  useEffect(() => {
    setTitleCount("bell", total);
    return () => setTitleCount("bell", 0);
  }, [total]);

  useEffect(() => {
    if (!items) return;
    const ids = new Set(items.map((item) => item.id));
    for (const id of [...shown.current]) {
      if (!ids.has(id)) { toast.dismiss(`notification:${id}`); shown.current.delete(id); }
    }
    if (!items.length) toast.dismiss("notification:more");
    const keys = items.map((item) => `${item.id}@${item.createdAt}`);
    if (known.current === null) { known.current = new Set(keys); return; } // first load: no popups for old ones
    // On the WhatsApp page the live inbox already pops up each new customer message; the bell does not repeat it.
    const onWhatsApp = pathname?.startsWith("/admin/whatsapp") ?? false;
    const fresh = items.filter((item, index) => !item.isRead && !known.current!.has(keys[index] ?? "") && !(onWhatsApp && item.type === "whatsapp.message"));
    for (const key of keys) known.current.add(key);
    if (!fresh.length) return;
    playBeep();
    for (const item of fresh.slice(0, MAX_POPUPS)) {
      shown.current.add(item.id);
      const open = () => {
        markRead.mutate(item.id);
        if (!item.href) return;
        if (/^https?:\/\//.test(item.href)) window.open(item.href, "_blank", "noopener,noreferrer");
        else router.push(item.href);
      };
      toast(item.title, {
        id: `notification:${item.id}`,
        description: item.body,
        duration: 12_000,
        action: item.href ? { label: "Open", onClick: open } : { label: "Mark read", onClick: () => markRead.mutate(item.id) },
      });
      desktopAlert(item.title, item.body, open);
    }
    if (fresh.length > MAX_POPUPS) toast(`${fresh.length - MAX_POPUPS} more new notifications`, { id: "notification:more", description: "Open the bell at the top to see them all." });
  }, [items, markRead, router, pathname]);

  return null;
}
