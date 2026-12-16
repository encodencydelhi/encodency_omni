"use client";
import { WhatsAppDemoSuite } from "../demo/suite";

export function WhatsappChannelPage({ initialSection }: { initialSection?: string } = {}) {
  return <WhatsAppDemoSuite initialSection={initialSection} />;
}
