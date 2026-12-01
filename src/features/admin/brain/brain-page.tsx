"use client";

import { useEffect, useRef, useState } from "react";
import { Brain, Building2, CheckCircle2, CircleHelp, Clock3, Globe2, ListChecks, RefreshCw, Save, ShieldCheck, Sparkles, Tag } from "lucide-react";
import { toast } from "sonner";
import { Badge, Button, Card, ConfirmDialog, EmptyState, Notice, Skeleton, x } from "@/features/admin/x/components/ui";
import { useTenancyContext } from "@/lib/api/tenancy-context";
import { cn } from "@/lib/utils/cn";
import { ApiError } from "@/types/api";
import { brainApi, type BrainProfile, type BrainResponse } from "./brain-api";
import { BusinessFields, FaqFields, GuidelinesFields, ServicesFields } from "./brain-form";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { AiCreditPreview } from '@/features/admin/growth/ai-credit-preview';
import { VoiceBrief } from '@/features/admin/growth/voice-brief';
import { growthApi,record,type Quote } from '@/features/admin/growth/growth-api';

const TABS = [
  { id: "business", label: "Business details", icon: Building2 },
  { id: "services", label: "Services & prices", icon: Tag },
  { id: "guidelines", label: "AI guidelines", icon: ListChecks },
  { id: "faqs", label: "FAQs", icon: CircleHelp },
] as const;
type Tab = (typeof TABS)[number]["id"];
const errorText = (cause: unknown, fallback: string) => cause instanceof Error ? cause.message : fallback;

export function BrainPage() {
  const { companyId, clientId } = useTenancyContext();
  return <BrainWorkspace key={`${companyId}:${clientId}`} companyId={companyId} clientId={clientId} />;
}

/** Each client has an isolated editor, using the shared admin workspace components. */
function BrainWorkspace({ companyId, clientId }: { companyId: string; clientId: string }) {
  const [data, setData] = useState<BrainResponse | null>(null);
  const [profile, setProfile] = useState<BrainProfile | null>(null);
  const [tab, setTab] = useState<Tab>("business");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"save" | "draft" | null>(null);
  const [draftNote, setDraftNote] = useState<string | null>(null);
  const [operationError, setOperationError] = useState<{ title: string; message: string; billing: boolean } | null>(null);
  const [confirm, setConfirm] = useState<"draft" | "discard" | null>(null);
  const [reload, setReload] = useState(0);
  const [quoteOpen,setQuoteOpen]=useState(false);
  const [mode,setMode]=useState<'full'|'compact'>('compact');
  const lifecycle = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!companyId || !clientId) return;
    const controller = new AbortController();
    lifecycle.current = controller;
    brainApi.get(companyId, clientId, controller.signal)
      .then(async next => {
        if(controller.signal.aborted)return;
        setData(next);setProfile(next.profile);setError(null);
        const proposed=new URLSearchParams(window.location.search).get('draft');
        if(proposed&&/^[a-f0-9-]{36}$/i.test(proposed)){
          try{const artifact=await growthApi(companyId,clientId).artifact(proposed,controller.signal);if(controller.signal.aborted)return;if(artifact.kind!=='BRAIN_DRAFT'||!record(artifact.payload).profile)throw new Error('This result is not a Brain draft.');setProfile(record(artifact.payload).profile as BrainProfile);setDraftNote('Imported from a source document. Review all facts before saving; this replaces the saved Brain only when you press Save.');}
          catch(cause){if(!controller.signal.aborted)setOperationError({title:'Could not open the document draft',message:errorText(cause,'Please return to Documents and try again.'),billing:false});}
        }
      })
      .catch((cause: unknown) => { if (!controller.signal.aborted) setError(errorText(cause, "Could not load the Brain.")); });
    return () => controller.abort();
  }, [companyId, clientId, reload]);

  const dirty = Boolean(data && profile && JSON.stringify(profile) !== JSON.stringify(data.profile));
  const save = async () => {
    if (!profile || !data?.ready || busy || !dirty) return;
    const controller = lifecycle.current;
    setBusy("save"); setOperationError(null);
    try {
      const next = await brainApi.save(companyId, clientId, profile);
      if (controller?.signal.aborted) return;
      setData(next); setProfile(next.profile); setDraftNote(null);
      toast.success("Brain saved. AI features for this client now use these facts.");
    } catch (cause) {
      if (controller?.signal.aborted) return;
      setOperationError({ title: "Could not save the Brain", message: errorText(cause, "Please try again."), billing: false });
    } finally { if (!controller?.signal.aborted) setBusy(null); }
  };
  const draft = async (quote:Quote) => {
    if (busy) return;
    const controller = lifecycle.current;
    setConfirm(null); setBusy("draft"); setOperationError(null);
    try {
      const next = await brainApi.draft(companyId, clientId,{mode,quoteHash:quote.quoteHash});
      if (controller?.signal.aborted) return;
      setProfile(next.profile); setTab("business");
      setQuoteOpen(false);
      setDraftNote(next.websiteRead ? "Made from your client's website. Review the facts across all four sections, then save the Brain." : `${next.websiteNote ?? "The website could not be read."} This draft uses the client's saved details. Review it before saving.`);
    } catch (cause) {
      if (controller?.signal.aborted) return;
      setOperationError({ title: "Could not create an AI draft", message: errorText(cause, "Please try again."), billing: ApiError.isApiError(cause) && cause.status === 402 });
      throw cause;
    } finally { if (!controller?.signal.aborted) setBusy(null); }
  };
  const counts: Partial<Record<Tab, number>> = profile ? { services: profile.services.length, guidelines: profile.doSay.length + profile.dontSay.length, faqs: profile.faqs.length } : {};
  const savedAt = data?.updatedAt ? new Date(data.updatedAt).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : null;

  return <div className="-mx-4 -my-5 min-h-[calc(100dvh-140px)] bg-[#F6F8FB] px-4 py-4 sm:-mx-5 sm:px-5 xl:-mx-6 xl:px-6" data-testid="brain-workspace">
    <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-3">
      <header className="mb-1 flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-[10px] bg-[#0F1B3D] text-white shadow-[0_2px_8px_rgba(15,27,61,0.2)]"><Brain className="size-5" /></span>
          <div className="min-w-0"><h1 className="text-[20px] font-semibold leading-6 tracking-[-0.015em] text-[#0F1B3D]">AI Brain</h1><p className="mt-0.5 text-[12.5px] leading-5 text-[#6B7890]">Manage the business facts and guidelines your AI uses for this client.</p></div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" href="/admin/growth">Documents & growth tools</Button>
          <Button icon={Sparkles} loading={busy === "draft"} disabled={!data || busy !== null || !data.ready} onClick={() => dirty ? setConfirm("draft") : setQuoteOpen(true)}>{busy === "draft" ? "Reading website…" : "Fill with AI from website"}</Button>
          <Button variant="primary" icon={Save} loading={busy === "save"} disabled={!data?.ready || !dirty || busy !== null} onClick={() => void save()}>{busy === "save" ? "Saving…" : "Save changes"}</Button>
        </div>
      </header>

      {!companyId || !clientId ? <Card><EmptyState icon={Building2} title="Select a client" description="Choose a client from the workspace switcher to manage their business facts and AI guidelines." /></Card>
        : error ? <Notice tone="red" title="Couldn't load the Brain" actions={<Button size="sm" icon={RefreshCw} onClick={() => { setError(null); setReload(value => value + 1); }}>Try again</Button>}>{error}</Notice>
        : !data || !profile ? <div className="space-y-3" role="status" aria-label="Loading AI Brain"><Skeleton className="h-16 w-full" /><Skeleton className="h-12 w-full" /><div className="grid gap-3 lg:grid-cols-2"><Skeleton className="h-96 w-full" /><Skeleton className="h-96 w-full" /></div></div>
        : <>
          <Card className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="flex min-w-0 items-center gap-2.5"><span className="grid size-9 shrink-0 place-items-center rounded-[8px] border border-[#E4E9F0] bg-[#F8FAFC] text-[#3C4A66]"><Building2 className="size-4" /></span><div className="min-w-0"><p className="text-[11px] text-[#6B7890]">Selected client</p><p className="break-words text-[13px] font-semibold text-[#0F1B3D]">{data.client.name}</p></div></div>
            <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 text-[11.5px] text-[#6B7890]">
              {data.client.website && <span className="flex min-w-0 items-center gap-1.5"><Globe2 className="size-3.5 shrink-0" /><span className="max-w-[220px] truncate" title={data.client.website}>{data.client.website.replace(/^https?:\/\//, "").replace(/\/$/, "")}</span></span>}
              {savedAt && <span className="flex items-center gap-1.5"><Clock3 className="size-3.5" />Last saved {savedAt}</span>}
              <Badge tone={dirty ? "amber" : data.empty ? "neutral" : "green"} icon={dirty || data.empty ? undefined : CheckCircle2}>{dirty ? "Unsaved changes" : data.empty ? "Not set up yet" : "Saved"}</Badge>
            </div>
          </Card>
          {!data.ready && <Notice tone="amber" title="Saving is temporarily unavailable">Ask your administrator to finish the server update for AI Brain. You can review your existing facts here.</Notice>}
          {operationError && <Notice tone="red" title={operationError.title} actions={operationError.billing ? <Button size="sm" href="/admin/billing#ai-credits">View AI credits</Button> : undefined}>{operationError.message}</Notice>}
          {draftNote && <Notice tone="blue" title="AI draft ready for review" icon={Sparkles}>{draftNote}</Notice>}
          {data.empty && !draftNote && !dirty && <Notice tone="blue" title="Give AI the right facts about your business">Fill the Brain from your website, or add your details below. Review everything before saving.</Notice>}

          <div className={cn(x.card, "overflow-hidden")}><div className="flex overflow-x-auto px-2 custom-scrollbar" role="tablist" aria-label="AI Brain sections">
            {TABS.map(item => { const Icon = item.icon; const active = tab === item.id; return <button key={item.id} type="button" role="tab" id={`brain-tab-${item.id}`} aria-controls={`brain-panel-${item.id}`} aria-selected={active} tabIndex={active ? 0 : -1} onClick={() => setTab(item.id)} onKeyDown={event => {
              const index = TABS.findIndex(value => value.id === item.id);
              const next = event.key === "ArrowRight" ? (index + 1) % TABS.length : event.key === "ArrowLeft" ? (index + TABS.length - 1) % TABS.length : event.key === "Home" ? 0 : event.key === "End" ? TABS.length - 1 : null;
              const nextTab = next !== null ? TABS[next] : undefined;
              if (nextTab) { event.preventDefault(); setTab(nextTab.id); document.getElementById(`brain-tab-${nextTab.id}`)?.focus(); }
            }} className={cn("relative flex h-12 shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3 text-[12.5px] font-semibold transition-colors", x.focus, active ? "border-[#2563EB] text-[#2563EB]" : "border-transparent text-[#6B7890] hover:bg-[#F8FAFC] hover:text-[#24324F]")}><Icon className="size-4" />{item.label}{counts[item.id] !== undefined && <span className={cn("rounded-sm px-1.5 py-0.5 text-[10.5px] tabular-nums", active ? "bg-[#EFF4FF] text-[#1D4ED8]" : "bg-[#F1F4F8] text-[#6B7890]")}>{counts[item.id]}</span>}</button>; })}
          </div></div>
          {TABS.map(item => <div key={item.id} role="tabpanel" id={`brain-panel-${item.id}`} aria-labelledby={`brain-tab-${item.id}`} hidden={tab !== item.id} tabIndex={0} className="min-w-0 focus-visible:outline-none">
            <fieldset disabled={busy !== null} className="min-w-0" aria-label={item.label}>
              {item.id === "business" && <><Card className="mb-3 space-y-2 p-3"><p className="text-xs font-medium">Dictate business details</p><VoiceBrief disabled={busy!==null} onTranscript={text=>setProfile(current=>current?{...current,about:`${current.about}${current.about?'\n':''}${text}`.slice(0,1500)}:current)}/></Card><BusinessFields profile={profile} onChange={setProfile} /></>}
              {item.id === "services" && <ServicesFields profile={profile} onChange={setProfile} />}
              {item.id === "guidelines" && <GuidelinesFields profile={profile} onChange={setProfile} />}
              {item.id === "faqs" && <FaqFields profile={profile} onChange={setProfile} />}
            </fieldset>
          </div>)}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#E4E9F0] bg-white px-4 py-3">
            <p className="flex max-w-[640px] items-start gap-2 text-[12px] leading-5 text-[#6B7890]"><ShieldCheck className="mt-0.5 size-4 shrink-0" />Saved facts guide replies, posts, WhatsApp and automations for this client. AI drafts stay here until you save.</p>
            {dirty && <div className="flex flex-wrap gap-2"><Button size="sm" disabled={busy !== null} onClick={() => setConfirm("discard")}>Discard changes</Button><Button size="sm" variant="primary" icon={Save} loading={busy === "save"} disabled={busy !== null || !data.ready} onClick={() => void save()}>Save Brain</Button></div>}
          </div>
          <ConfirmDialog open={confirm !== null} onOpenChange={open => { if (!open) setConfirm(null); }} title={confirm === "draft" ? "Replace unsaved changes with an AI draft?" : "Discard unsaved changes?"} description={confirm === "draft" ? "The new website draft will replace your current edits across all sections. Your saved Brain stays as it is until you save again." : "Your edits across all sections will be replaced with the last saved Brain."} confirmLabel={confirm === "draft" ? "Preview draft credits" : "Discard changes"} destructive={confirm === "discard"} onConfirm={() => { if (confirm === "draft") {setConfirm(null);setQuoteOpen(true);return;} setProfile(data.profile); setDraftNote(null); setOperationError(null); setConfirm(null); }} />
          <Dialog open={quoteOpen} onOpenChange={open=>{if(!busy)setQuoteOpen(open);}}><DialogContent className="sm:max-w-xl"><DialogHeader><DialogTitle>Website draft · AI credit preview</DialogTitle><DialogDescription>Choose a draft size and check available credits before generating. Review the result before saving.</DialogDescription></DialogHeader><fieldset disabled={busy!==null} className="flex flex-wrap gap-4 text-sm"><legend className="mb-2 text-xs font-medium">Draft size</legend><label className="flex items-center gap-2"><input type="radio" name="brain-mode" checked={mode==='compact'} onChange={()=>setMode('compact')}/>Compact · concise facts</label><label className="flex items-center gap-2"><input type="radio" name="brain-mode" checked={mode==='full'} onChange={()=>setMode('full')}/>Full</label></fieldset><AiCreditPreview identity={`${companyId}:${clientId}:${mode}`} estimate={()=>brainApi.estimate(companyId,clientId,mode)} onGenerate={draft} disabled={busy!==null}/></DialogContent></Dialog>
        </>}
    </div>
  </div>;
}
