"use client";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import Link from "next/link";
import { Field } from "./ui";
import type { AiAutoReply, Settings } from "./mock-service";

export const DEFAULT_AI_AUTO_REPLY: AiAutoReply = { enabled: false, knowledge: "", instructions: "", maxPerHour: 5, replyToNewContacts: true, humanPauseHours: 2, handoffKeywords: null };
const KNOWLEDGE_PLACEHOLDER = `Example:
Indo Himalayan Expo 2027 is on 19–21 October 2027 in Haridwar, Uttarakhand.
Visitor entry: register on our website; venue and entry details are shared later.
Stall booking: send your space requirement; our team confirms allocation separately.
Help desk: +91 96549 00525 (10 am – 6 pm).`;

/** AI auto-reply settings: the AI answers customers who write first, only from this knowledge, and hands over to the team when unsure. */
export function AiAutoReplyFields({ draft, setDraft, disabled }: { draft: Settings; setDraft: (next: Settings) => void; disabled: boolean }) {
  const value = { ...DEFAULT_AI_AUTO_REPLY, ...(draft.aiAutoReply ?? {}) };
  const set = (patch: Partial<AiAutoReply>) => setDraft({ ...draft, aiAutoReply: { ...value, ...patch } });
  const [phrases, setPhrases] = useState((value.handoffKeywords ?? []).join(", "));
  const pause = value.humanPauseHours ?? 2;
  return (
    <fieldset disabled={disabled} className="space-y-3 rounded-lg border p-3 text-xs md:col-span-2">
      <legend className="px-1 font-semibold">AI Auto-Reply</legend>
      <p className="text-slate-500">
        When a customer messages this number, OpenAI answers on its own using this client&apos;s <Link href="/admin/ai-brain" className="font-semibold text-emerald-700 underline">AI Brain</Link> (the main knowledge, shared by every AI feature) plus any extra WhatsApp knowledge below. It replies in the customer&apos;s own language: Hinglish to Hinglish, Hindi to Hindi, English to English.
        If it is not sure, or the customer asks for a person or complains, it sends a short &quot;our team will reply soon&quot; note, marks the chat Needs Team and notifies the assigned person (or Owners and Admins). It keeps answering questions it knows, and stays quiet for {pause} hour{pause === 1 ? "" : "s"} after someone from your team replies (or until handed back, after Take Over in the Team Inbox).
        For many brands or events on one number, add a knowledge pack per brand and per event in the <strong>AI Knowledge</strong> tab: the AI picks the right one for each chat.
        It never answers people who sent STOP, waits about 8 seconds so keyword automations and your team go first, and replies are free inside WhatsApp&apos;s 24-hour window (only AI credits are used).
      </p>
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" checked={value.enabled} onChange={(event) => set({ enabled: event.target.checked })} />
        Let AI Reply To Customers Automatically
      </label>
      <Field label="Extra WhatsApp Knowledge (Optional — The AI Brain Is Used Automatically)">
        <Textarea rows={8} maxLength={8000} value={value.knowledge} placeholder={KNOWLEDGE_PLACEHOLDER} onChange={(event) => set({ knowledge: event.target.value })} />
      </Field>
      <p className="text-slate-500">
        {`${value.knowledge.length} / 8000 characters. Add only what the AI Brain does not already have (WhatsApp-specific FAQs, help numbers). The AI never invents anything that is not in the Brain or here.`}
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
        <Field label="Hours The AI Stays Quiet After A Team Member Replies">
          <Input type="number" min={1} max={48} value={pause} onChange={(event) => set({ humanPauseHours: Math.min(48, Math.max(1, Math.floor(Number(event.target.value) || 1))) })} />
        </Field>
        <Field label="Phrases That Send The Chat Straight To The Team (Optional)">
          <Input value={phrases} placeholder="Empty = built-in list (agent, human, insaan, call karo, …)" onChange={(event) => { setPhrases(event.target.value); const list = event.target.value.split(",").map((item) => item.trim()).filter(Boolean); set({ handoffKeywords: list.length ? list.slice(0, 40) : null }); }} />
        </Field>
      </div>
    </fieldset>
  );
}
