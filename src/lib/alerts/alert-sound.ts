"use client";

import { useSyncExternalStore } from "react";

/**
 * One switch for every alert sound in the app (bell notifications and the WhatsApp inbox). Stored per browser; on by default.
 */
const KEY = "omni:alert-sound";
const EVENT = "omni:alert-sound-changed";

export function alertSoundEnabled(): boolean {
  if (typeof window === "undefined") return false;
  try { return window.localStorage.getItem(KEY) !== "off"; } catch { return true; }
}

export function setAlertSound(on: boolean) {
  try { window.localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* private mode: keep the default */ }
  window.dispatchEvent(new Event(EVENT));
  if (on) playBeep(true);
}

function subscribe(listener: () => void) {
  window.addEventListener(EVENT, listener);
  window.addEventListener("storage", listener);
  return () => { window.removeEventListener(EVENT, listener); window.removeEventListener("storage", listener); };
}

/** React view of the switch, in sync across components and tabs. */
export function useAlertSound(): [boolean, (on: boolean) => void] {
  const on = useSyncExternalStore(subscribe, alertSoundEnabled, () => false);
  return [on, setAlertSound];
}

let audio: AudioContext | null = null;
let lastBeep = 0;

/**
 * A short two-tone beep made in the browser (no sound file). Rate limited so a burst of alerts beeps once. Browsers only
 * allow sound after the person has clicked somewhere on the page; before that the beep is silently skipped.
 */
export function playBeep(force = false) {
  if (typeof window === "undefined" || (!force && !alertSoundEnabled())) return;
  const now = Date.now();
  if (!force && now - lastBeep < 1500) return;
  lastBeep = now;
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    audio ??= new Ctx();
    if (audio.state === "suspended") void audio.resume();
    const start = audio.currentTime;
    for (const [offset, frequency] of [[0, 880], [0.16, 1175]] as const) {
      const osc = audio.createOscillator(), gain = audio.createGain();
      osc.type = "sine";
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start + offset);
      gain.gain.exponentialRampToValueAtTime(0.18, start + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + offset + 0.14);
      osc.connect(gain).connect(audio.destination);
      osc.start(start + offset);
      osc.stop(start + offset + 0.15);
    }
  } catch { /* sound is a nicety, never an error */ }
}

/** Desktop notification when the tab is in the background and the person allowed it. */
export function desktopAlert(title: string, body: string, onClick?: () => void) {
  if (typeof window === "undefined" || !("Notification" in window) || Notification.permission !== "granted" || !document.hidden) return;
  try {
    const shown = new Notification(title, { body: body.slice(0, 180), tag: `${title}:${body}`.slice(0, 120) });
    shown.onclick = () => { window.focus(); onClick?.(); shown.close(); };
  } catch { /* some browsers only allow this from a service worker */ }
}
