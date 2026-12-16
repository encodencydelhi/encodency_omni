"use client";
import { WhatsAppDemoSuite } from "../demo/suite";

export function WhatsappChannelPage({ initialSection, initialContact }: { initialSection?: string; initialContact?: string } = {}) {
  return <WhatsAppDemoSuite initialSection={initialSection} initialContact={initialContact} />;
}
