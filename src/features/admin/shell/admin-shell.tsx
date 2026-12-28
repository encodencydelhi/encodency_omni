"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils/cn";
import { AdminRouteGuard } from "@/features/auth/components/admin-route-guard";
import { useAuth } from "@/features/auth/components/auth-provider";
import { useDisplayPreferencesVersion } from "@/lib/api/display-preferences";
import { SuspendedAccessGate } from "@/features/auth/components/suspended-access-gate";
import { AssistantProvider } from "@/features/assistant/assistant-provider";
import { AdminProvider, useAdminContext } from "./admin-context";
import { AdminFooter } from "./admin-footer";
import { AdminSidebar } from "./admin-sidebar";
import { AdminTopbar } from "./admin-topbar";

import { AdminBreadcrumb } from "./admin-breadcrumb";
import { PublicAnnouncementBanner } from "@/features/global-settings/components/public-announcement-banner";
import { AiAssistantFloatingBot } from "@/features/assistant/ai-assistant-floating-bot";
import { SetupGuide } from "@/features/admin/onboarding/setup-guide";

/**
 * Routes that take over the whole viewport: no admin sidebar, topbar or footer.
 * Immersive builders (the Meta Ads Manager campaign wizard) own their own chrome
 * and close back into their workspace.
 */
const FULLSCREEN_ROUTES = [
  "/admin/meta/ads/create",
  "/admin/meta/ads-manager/create",
];

function isFullscreenRoute(pathname: string | null) {
  if (!pathname) return false;
  return FULLSCREEN_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );
}

function Shell({ children }: { children: ReactNode }) {
  const { isSidebarCollapsed } = useAdminContext();
  const pathname = usePathname();
  const { status, user } = useAuth();
  const reviewerBanner = user?.isMetaReviewer ? <div role="status" className="border-b border-amber-300 bg-amber-100 px-4 py-1 text-center text-xs font-medium text-amber-950">{"Reviewer account \u2013 limited access for Meta App Review"}</div> : null;
  // Redraws the page when the user's date / number preferences change.
  const preferencesVersion = useDisplayPreferencesVersion(status === "authenticated");

  if (isFullscreenRoute(pathname)) {
    return (
      <div className="admin-shell h-dvh w-full overflow-hidden bg-[#F5F8FC] text-[#172044]">
        {children}
      </div>
    );
  }

  return (
    <div className="admin-shell min-h-dvh bg-[#F5F8FC] text-[#172044] overflow-x-hidden max-w-full">
      <AdminSidebar />
      <div className={cn("flex min-h-dvh flex-col transition-[padding] duration-200 min-w-0 max-w-full overflow-x-hidden pt-[92px]", isSidebarCollapsed ? "lg:pl-[64px]" : "lg:pl-[220px]")}>
        <AdminTopbar />
        {reviewerBanner}
        <AdminBreadcrumb />
        <PublicAnnouncementBanner audience="all_companies" className="px-4 pt-3 sm:px-5 xl:px-6" />
        <main key={preferencesVersion} className="w-full flex-1 min-w-0 max-w-full px-4 py-5 sm:px-5 xl:px-6 pb-36">{children}</main>
        <AdminFooter />
      </div>
      <AiAssistantFloatingBot />
      <SetupGuide />
    </div>
  );
}

export function AdminShell({ children }: { children: ReactNode }) { 
  return (
    // Signed-in check from the server session (GET /users/me); unauthenticated visitors go to /login.
    <AdminRouteGuard>
      <SuspendedAccessGate>
        <AdminProvider>
          <AssistantProvider>
            <Shell>{children}</Shell>
          </AssistantProvider>
        </AdminProvider>
      </SuspendedAccessGate>
    </AdminRouteGuard>
  ); 
}
