"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const serverSnapshot = () => "";
const originSnapshot = () => window.location.origin;

/** Browser origin is immutable for the life of this document; keep server hydration deterministic. */
export function useBrowserOrigin() {
  return useSyncExternalStore(subscribe, originSnapshot, serverSnapshot);
}
