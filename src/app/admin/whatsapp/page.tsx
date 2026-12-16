import { WhatsappChannelPage } from "@/features/admin/channels/components/whatsapp-channel-page";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  const section = typeof query.section === "string" ? query.section : undefined;
  const contact = typeof query.contact === "string" && /^[0-9a-f-]{36}$/i.test(query.contact) ? query.contact : undefined;
  // A notification link (?section=Team Inbox&contact=...) opens that chat, also when the page is already open.
  return <WhatsappChannelPage key={`${section ?? ""}:${contact ?? ""}`} initialSection={section} initialContact={contact} />;
}
