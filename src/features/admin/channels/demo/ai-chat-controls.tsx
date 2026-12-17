"use client";
import { useState } from "react";
import { toast } from "sonner";
import { BotIcon, HandIcon, SparklesIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { nativeWhatsAppApi } from "./native-api";
import type { Contact } from "./mock-service";

/**
 * Team Inbox controls between the AI and the team for one chat: who is answering, the topic (knowledge pack) the AI
 * uses, Take Over / Hand Back, an AI draft for the composer, and the AI's note when it handed the chat to the team.
 */
export function AiChatControls({ scope, contact, aiEnabled, pauseHours, canEdit, canSend, onDraft, onChanged }: {
  scope: string; contact: Contact; aiEnabled: boolean; pauseHours: number; canEdit: boolean; canSend: boolean;
  onDraft: (text: string) => void; onChanged: () => Promise<unknown> | void;
}) {
  const [busy, setBusy] = useState<"pause" | "draft" | null>(null);
  const paused = !!contact.aiPaused, handedOff = contact.chatStatus === "HUMAN_HANDOFF";
  const setPaused = async (next: boolean) => {
    setBusy("pause");
    try { await nativeWhatsAppApi.setAiPaused(scope, contact.id, next); await onChanged(); toast.success(next ? "You Took Over This Chat. The AI Stays Out Until You Hand It Back." : "Handed Back To The AI. It Answers The Customer's Next Message."); }
    catch (error) { toast.error(error instanceof Error ? error.message : "That did not work. Try again."); } finally { setBusy(null); }
  };
  const draft = async () => {
    setBusy("draft");
    try {
      const result = await nativeWhatsAppApi.aiDraft(scope, contact.id);
      if (!result.text.trim()) { toast.info(result.needsInfo ? `The AI has no answer: ${result.needsInfo} is not in the knowledge.` : "The AI has no answer for this. Write the reply yourself."); return; }
      onDraft(result.text);
      const notes = [result.pack ? `Topic: ${result.pack.name}` : "", result.unsupported.length ? `Check before sending: ${result.unsupported.join(", ")} is not in the knowledge` : "", result.confidence === "low" ? "The AI was not sure" : ""].filter(Boolean);
      (result.unsupported.length || result.confidence === "low" ? toast.warning : toast.success)("AI Draft Added To The Reply Box. Check It, Then Send.", { description: notes.join(" · ") || undefined });
    } catch (error) { toast.error(error instanceof Error ? error.message : "The AI draft could not be made."); } finally { setBusy(null); }
  };
  return <div className="mb-2 space-y-2">
    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
      <span className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-semibold ${!aiEnabled ? "bg-slate-100 text-slate-600" : paused ? "bg-amber-100 text-amber-800" : "bg-violet-100 text-violet-700"}`}><BotIcon className="size-3" aria-hidden />{!aiEnabled ? "AI Auto-Reply Off" : paused ? "AI Off · Team Is Handling This Chat" : "AI On"}</span>
      {contact.aiPack && <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-600" title="The knowledge pack the AI uses for this chat">Topic: {contact.aiPack}</span>}
      <span className="ml-auto flex flex-wrap gap-1">
        {aiEnabled && (paused
          ? <Button size="xs" variant="outline" disabled={!canEdit || !!busy} onClick={() => void setPaused(false)}><BotIcon className="size-3" />Hand Back To AI</Button>
          : <Button size="xs" variant="outline" disabled={!canEdit || !!busy} onClick={() => void setPaused(true)} title="The AI stops answering this chat until you hand it back (or resolve the chat)"><HandIcon className="size-3" />Take Over</Button>)}
        <Button size="xs" variant="outline" disabled={!canSend || !!busy} onClick={() => void draft()} title="The AI writes a reply into the box for you to check. Nothing is sent."><SparklesIcon className="size-3" />{busy === "draft" ? "Writing…" : "AI Draft"}</Button>
      </span>
    </div>
    {handedOff && <div className="rounded border border-amber-200 bg-amber-50 p-2 text-[11px] text-amber-900">
      <p className="font-semibold">The AI handed this chat to your team.</p>
      {contact.handoffSummary && <p className="mt-0.5">{contact.handoffSummary}</p>}
      {contact.handoffNeeds && <p className="mt-0.5">Not in the knowledge: <strong>{contact.handoffNeeds}</strong>. Add the answer under AI Knowledge so the AI can answer it next time.</p>}
      <p className="mt-1 text-amber-800/80">{paused ? "The AI stays out of this chat until you hand it back or resolve it." : `It still answers questions its knowledge covers, and stays quiet for ${pauseHours} hour${pauseHours === 1 ? "" : "s"} after someone from the team replies. Take Over to stop it completely; Mark Resolved when done.`}</p>
    </div>}
  </div>;
}
