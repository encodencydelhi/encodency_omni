import type { Metadata } from "next";
import { PublicReview } from "@/features/admin/growth/public-review";
export const metadata: Metadata = {
  title: "Client workspace",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export default async function Page({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <PublicReview token={token} />;
}
