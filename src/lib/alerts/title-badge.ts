"use client";

/**
 * Unread count in the browser tab title, e.g. "(3) WhatsApp · Media360". Several parts of the app can report a count
 * (bell, WhatsApp inbox); the title shows the largest so the same message is not counted twice. Re-applied when Next.js
 * changes the title on navigation.
 */
const counts = new Map<string, number>();
let observer: MutationObserver | null = null;
let applying = false;

const strip = (title: string) => title.replace(/^\(\d+\+?\)\s/, "");

function apply() {
  if (typeof document === "undefined") return;
  const total = Math.max(0, ...counts.values());
  const base = strip(document.title);
  const next = total > 0 ? `(${total > 99 ? "99+" : total}) ${base}` : base;
  if (document.title === next) return;
  applying = true;
  document.title = next;
  applying = false;
}

export function setTitleCount(source: string, count: number) {
  if (typeof document === "undefined") return;
  if (count > 0) counts.set(source, count);
  else counts.delete(source);
  if (!observer && typeof MutationObserver !== "undefined") {
    observer = new MutationObserver(() => { if (!applying) apply(); });
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
  }
  apply();
}
