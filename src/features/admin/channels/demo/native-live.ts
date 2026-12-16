"use client";

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { streamNativeLive } from "./native-api";

/** One Team Inbox change pushed by the server. Only chats this person may see are ever sent. */
export interface LiveInboxEvent {
  kind: "message" | "status" | "conversation";
  contactId?: string;
  direction?: "INBOUND" | "OUTBOUND";
  name?: string;
  preview?: string;
  messageId?: string;
  /** The chat is assigned to the signed-in member. */
  mine?: boolean;
}

export type LiveState = "connecting" | "live" | "offline";

/** The chat open on screen right now; its new messages need no popup. */
let openChat = "";
export const setOpenLiveChat = (contactId: string) => { openChat = contactId; };
export const isOpenLiveChat = (contactId?: string) => !!contactId && contactId === openChat && typeof document !== "undefined" && !document.hidden;

/**
 * Keeps a live connection to the server for this WhatsApp workspace: every change refreshes the inbox at once (the
 * regular 5-second refresh stays as a safety net), and a new customer message calls `onInbound`. Reconnects on its own.
 */
export function useWhatsAppLive(scope: string, enabled: boolean, onInbound?: (event: LiveInboxEvent) => void): LiveState {
  const queryClient = useQueryClient();
  const [state, setState] = useState<LiveState>("connecting");
  const handler = useRef(onInbound);
  useEffect(() => { handler.current = onInbound; });

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    let attempt = 0;
    let wait: ReturnType<typeof setTimeout> | undefined, refresh: ReturnType<typeof setTimeout> | undefined;
    const invalidate = () => {
      clearTimeout(refresh);
      refresh = setTimeout(() => { void queryClient.invalidateQueries({ queryKey: ["whatsapp-native", scope] }); }, 200);
    };
    const run = async () => {
      while (!controller.signal.aborted) {
        try {
          await streamNativeLive(scope, (type, data) => {
            if (type === "ready") { attempt = 0; setState("live"); return; }
            if (type !== "inbox") return;
            invalidate();
            const event = data as unknown as LiveInboxEvent;
            if (event.kind === "message" && event.direction === "INBOUND") handler.current?.(event);
          }, controller.signal);
        } catch {
          if (controller.signal.aborted) return;
        }
        if (controller.signal.aborted) return;
        setState("offline");
        attempt += 1;
        await new Promise<void>((resolve) => { wait = setTimeout(resolve, Math.min(30_000, 1000 * 2 ** Math.min(attempt, 5))); });
      }
    };
    void run();
    return () => { controller.abort(); clearTimeout(wait); clearTimeout(refresh); };
  }, [scope, enabled, queryClient]);

  return enabled ? state : "offline";
}
