"use client";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "./ui";
import type { AiAutoReply, Settings } from "./mock-service";

export const DEFAULT_AI_AUTO_REPLY: AiAutoReply = { enabled: false, knowledge: "", instructions: "", maxPerHour: 5, replyToNewContacts: true };
const KNOWLEDGE_PLACEHOLDER = `Example:
Indo Himalayan Expo 2027 is on 19–21 October 2027 in Haridwar, Uttarakhand.
Visitor entry: register on our website; venue and entry details are shared later.
Stall booking: send your space requirement; our team confirms allocation separately.
Help desk: +91 96549 00525 (10 am – 6 pm).`;

/** AI auto-reply settings: the AI answers customers who write first, only from this knowledge, and hands over to the team when unsure. */
export function AiAutoReplyFields({ draft, setDraft, disabled }: { draft: Settings; setDraft: (next: Settings) => void; disabled: boolean }) {
  const value = { ...DEFAULT_AI_AUTO_REPLY, ...(draft.aiAutoReply ?? {}) };
  const set = (patch: Partial<AiAutoReply>) => setDraft({ ...draft, aiAutoReply: { ...value, ...patch } });
  const tooShort = value.enabled && value.knowledge.trim().length < 20;
  return (
    <fieldset disabled={disabled} className="space-y-3 rounded-lg border p-3 text-xs md:col-span-2">
      <legend className="px-1 font-semibold">AI Auto-Reply</legend>
      <p className="text-slate-500">
        When a customer messages this number, the AI answers on its own using only the knowledge below. If it is not sure, or the customer asks for a person or complains,
        it sends a short &quot;our team will reply soon&quot; note and moves the chat to Human Handoff, and the AI stays silent there until someone closes the conversation.
        It never answers people who sent STOP, waits about 8 seconds so keyword automations and your team go first, and replies are free inside WhatsApp&apos;s 24-hour window (only AI credits are used).
      </p>
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" checked={value.enabled} onChange={(event) => set({ enabled: event.target.checked })} />
        Let AI Reply To Customers Automatically
      </label>
      <Field label="Business Knowledge (What The AI May Say)">
        <Textarea rows={8} maxLength={8000} value={value.knowledge} placeholder={KNOWLEDGE_PLACEHOLDER} onChange={(event) => set({ knowledge: event.target.value })} />
      </Field>
      <p className={tooShort ? "text-rose-600" : "text-slate-500"}>
        {tooShort ? "Add at least 20 characters of knowledge before switching AI on." : `${value.knowledge.length} / 8000 characters. Dates, venue, prices, timings, FAQs, links and help numbers: the AI will not invent anything that is not here.`}
      </p>
      <Field label="Extra Instructions For The AI (Optional)">
        <Textarea rows={2} maxLength={1000} value={value.instructions} placeholder="e.g. Sign replies as Expo Team. Keep answers to two lines." onChange={(event) => set({ instructions: event.target.value })} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Max AI Replies Per Customer Per Hour">
          <Input type="number" min={1} max={20} value={value.maxPerHour} onChange={(event) => set({ maxPerHour: Math.min(20, Math.max(1, Math.floor(Number(event.target.value) || 1))) })} />
        </Field>
        <label className="flex items-start gap-2 pt-5">
          <input type="checkbox" className="mt-0.5" checked={value.replyToNewContacts} onChange={(event) => set({ replyToNewContacts: event.target.checked })} />
          <span>Also Reply To New People Who Message First (Not Yet Opted In). Turn Off To Answer Only Opted-In Contacts.</span>
        </label>
      </div>
    </fieldset>
  );
}
