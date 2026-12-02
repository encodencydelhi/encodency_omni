import type { Metadata } from "next";
import { WeeklyReportPage } from "@/features/admin/weekly-report/weekly-report-page";

export const metadata: Metadata = { title: "Weekly AI report", description: "The client's last 7 days with AI next steps." };

export default function Page() {
  return <WeeklyReportPage />;
}
