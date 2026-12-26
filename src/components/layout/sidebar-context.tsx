"use client";

import { createContext, useCallback, useContext, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";

const COLLAPSE_STORAGE_KEY = "enc:sidebar-collapsed";
const CHANGE_EVENT = "sidebar-preference-change";
const getServerSnapshot = () => false;
function getSnapshot() {
  try { return window.localStorage.getItem(COLLAPSE_STORAGE_KEY) === "true"; }
  catch { return false; }
}
function subscribe(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener(CHANGE_EVENT, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(CHANGE_EVENT, listener);
  };
}

interface SidebarContextValue {
  isCollapsed: boolean;
  toggleCollapsed: () => void;
  isMobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
}

const SidebarContext = createContext<SidebarContextValue | null>(null);

/**
 * Sidebar chrome state.
 *
 * The collapsed preference is a per-device convenience, so browser storage is
 * the right home for it — it never needs to reach the server. Reads are
 * guarded because storage can throw in restricted contexts.
 */
export function SidebarProvider({ children }: { children: ReactNode }) {
  const storedCollapsed = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [sessionCollapsed, setSessionCollapsed] = useState<boolean | null>(null);
  const isCollapsed = sessionCollapsed ?? storedCollapsed;
  const [isMobileOpen, setMobileOpen] = useState(false);

  const toggleCollapsed = useCallback(() => {
      const next = !isCollapsed;
      try {
        window.localStorage.setItem(COLLAPSE_STORAGE_KEY, String(next));
        setSessionCollapsed(null);
        window.dispatchEvent(new Event(CHANGE_EVENT));
      } catch {
        setSessionCollapsed(next);
      }
  }, [isCollapsed]);

  const value = useMemo(
    () => ({ isCollapsed, toggleCollapsed, isMobileOpen, setMobileOpen }),
    [isCollapsed, isMobileOpen, toggleCollapsed],
  );

  return <SidebarContext.Provider value={value}>{children}</SidebarContext.Provider>;
}

export function useSidebar(): SidebarContextValue {
  const context = useContext(SidebarContext);
  if (!context) throw new Error("useSidebar must be used inside a SidebarProvider");
  return context;
}
