import type { MessageWindow } from "../live/meta-messaging-api";

export function windowLabel(window: MessageWindow) {
  return window.kind === "standard" ? "Reply window open" : window.kind === "human_agent" ? `Human agent only (${window.daysLeft} days left)` : "Closed";
}
export function customerTime(offset: number | null, now = Date.now()) {
  if (offset === null || !Number.isFinite(offset) || offset < -12 || offset > 14) return null;
  const time = new Date(now + offset * 3600000).toLocaleTimeString("en-IN", { timeZone: "UTC", hour: "2-digit", minute: "2-digit" });
  return `${time} (UTC${offset >= 0 ? "+" : ""}${offset})`;
}
export function safeAttachmentUrl(value: string | null) {
  try { const url = new URL(value || ""); return url.protocol === "https:" ? url.toString() : null; } catch { return null; }
}
