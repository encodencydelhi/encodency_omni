import type { Metadata } from "next";
import { BrainPage } from "@/features/admin/brain/brain-page";

export const metadata: Metadata = { title: "AI Brain", description: "The client's facts every AI feature uses." };

export default function Page() {
  return <BrainPage />;
}
