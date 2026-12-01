import type { Metadata } from "next";
import { GrowthPage } from "@/features/admin/growth/growth-page";
export const metadata: Metadata = {
  title: "Growth workspace",
  description: "Client conversations, campaigns, approvals and next actions.",
};
export default function Page() {
  return <GrowthPage />;
}
