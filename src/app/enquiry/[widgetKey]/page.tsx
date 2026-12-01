import type { Metadata } from "next";
import { PublicEnquiry } from "@/features/admin/growth/public-enquiry";
export const metadata: Metadata = {
  title: "Business enquiry",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export default async function Page({
  params,
}: {
  params: Promise<{ widgetKey: string }>;
}) {
  const { widgetKey } = await params;
  return <PublicEnquiry widgetKey={widgetKey} />;
}
