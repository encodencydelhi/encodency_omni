"use client";

import { useMemo, useState } from "react";
import { AtSign, Loader2, Ruler, Users, X } from "lucide-react";
import { toast } from "sonner";
import { integrationsApi } from "@/features/admin/integrations/live/integrations-api";
import { metaSocialApi } from "@/features/admin/meta/live/meta-social-api";
import { ApiError } from "@/types/api";
import { adviseSizes } from "../lib/size-advisor";
import type { ContentType, MediaAsset, Platform } from "../types/content.types";

export interface LinkedInMentionPick {
  urn: string;
  name: string;
}

const INSTAGRAM_USERNAME = /^(?!.*\.\.)[A-Za-z0-9._]{1,30}$/;
const box = "overflow-hidden rounded-sm border border-[#E2E8F0] bg-white shadow-xs";
const head = "flex items-center gap-2 border-b border-[#EDF1F5] px-3.5 py-2";
const input = "h-8 min-w-0 flex-1 rounded-sm border border-[#D7DEE8] px-2.5 text-[12px] focus:border-[#1769DF] focus:outline-none";
const chip = "inline-flex items-center gap-1 rounded-full bg-[#EEF4FF] px-2 py-0.5 text-[11.5px] font-medium text-[#1D4ED8]";

/** Which size to use for every chosen platform, whether each attached file fits, and one shape for all of them. */
export function SizeAdvisorCard({ channels, contentTypes, media }: { channels: Platform[]; contentTypes: Partial<Record<Platform, ContentType>>; media: MediaAsset[] }) {
  const advice = useMemo(() => adviseSizes(channels, contentTypes, media), [channels, contentTypes, media]);
  if (!channels.length) return null;
  const unread = media.filter((m) => (m.type === "image" || m.type === "video") && !(m.width && m.height)).length;
  return (
    <section className={box}>
      <div className={head}>
        <Ruler className="size-3.5 text-[#1769DF]" />
        <h3 className="text-[13px] font-semibold text-[#172044]">Recommended sizes</h3>
      </div>
      <div className="space-y-2 p-3.5 text-[12px] text-[#33415C]">
        {advice.platforms.length > 1 && (
          <p className={advice.common ? "rounded-sm bg-[#ECFDF3] px-2.5 py-1.5 text-[#05603A]" : "rounded-sm bg-[#FFFAEB] px-2.5 py-1.5 text-[#93370D]"}>
            {advice.common
              ? `One size for all selected platforms: ${advice.common.size} (${advice.common.ratio}).`
              : "No single shape suits every selected platform. Use the size shown for each one (Content Studio can crop per platform)."}
          </p>
        )}
        <ul className="space-y-1">
          {advice.platforms.map((p) => (
            <li key={p.platform} className="flex flex-wrap justify-between gap-x-3">
              <span className="font-medium text-[#172044]">{p.label}{p.contentType ? ` · ${p.contentType.replace(/-/g, " ")}` : ""}</span>
              <span>{p.recommended}</span>
            </li>
          ))}
        </ul>
        {advice.files.map((file) =>
          file.misfits.length || file.lowResolution ? (
            <p key={file.id} className="rounded-sm bg-[#FFFAEB] px-2.5 py-1.5 text-[#93370D]">
              <b>{file.name}</b> is {file.width} × {file.height}
              {file.misfits.length ? `: it will be cropped for ${file.misfits.map((m) => `${m.label} (wants ${m.wants})`).join(", ")}.` : "."}
              {file.lowResolution ? " It is below 1080 px, so it may look soft." : ""}
            </p>
          ) : (
            <p key={file.id} className="text-[#05603A]">
              {file.name} ({file.width} × {file.height}) fits every selected platform.
            </p>
          ),
        )}
        {unread > 0 && <p className="text-[11px] text-[#7A87A0]">{unread} attached file{unread === 1 ? "" : "s"} without size information (re-upload to check).</p>}
      </div>
    </section>
  );
}

/** Instagram collab: up to 3 public accounts are invited; the post shows on their profile once they accept. */
export function InstagramCollaborators({ value, onChange }: { value: string[]; onChange: (next: string[]) => void }) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const names = draft.split(/[\s,]+/).map((n) => n.trim().replace(/^@/, "").toLowerCase()).filter(Boolean);
    const bad = names.filter((n) => !INSTAGRAM_USERNAME.test(n));
    if (bad.length) return toast.error(`Not an Instagram username: ${bad.join(", ")}`);
    const next = [...new Set([...value, ...names])];
    if (next.length > 3) return toast.error("Instagram allows at most 3 collaborators.");
    onChange(next);
    setDraft("");
  };
  return (
    <section className={box}>
      <div className={head}>
        <Users className="size-3.5 text-[#E1306C]" />
        <h3 className="text-[13px] font-semibold text-[#172044]">Instagram collaborators</h3>
        <span className="ml-auto text-[11px] text-[#7A87A0]">{value.length}/3</span>
      </div>
      <div className="space-y-2 p-3.5">
        <div className="flex gap-2">
          <input className={input} value={draft} placeholder="@username" onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), add())} disabled={value.length >= 3} />
          <button type="button" onClick={add} disabled={!draft.trim() || value.length >= 3} className="h-8 rounded-sm border border-[#D7DEE8] px-3 text-[12px] font-semibold text-[#24365A] hover:bg-slate-50 disabled:opacity-50">Add</button>
        </div>
        {value.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {value.map((name) => (
              <span key={name} className={chip}>@{name}<button type="button" aria-label={`Remove ${name}`} onClick={() => onChange(value.filter((n) => n !== name))}><X className="size-3" /></button></span>
            ))}
          </div>
        )}
        <p className="text-[11px] text-[#7A87A0]">Works for photos and Reels. Each account must be public and accept the invite in Instagram; then the post appears on their profile too. Facebook and LinkedIn have no collaborator option in their APIs.</p>
      </div>
    </section>
  );
}

export type FacebookMentionPick = { id: string; name: string };

/** Facebook: mention other Pages (Meta Page Mentions). Type "@Page name" in the caption to place it; otherwise it is added at the end. */
export function FacebookPageMentions({ companyId, clientId, value, onChange }: { companyId: string | null; clientId: string | null; value: FacebookMentionPick[]; onChange: (next: FacebookMentionPick[]) => void }) {
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const find = async () => {
    if (!companyId || !clientId || !draft.trim()) return;
    if (value.length >= 5) return toast.error("Mention at most 5 Pages.");
    setBusy(true);
    try {
      const page = await metaSocialApi.findPage(companyId, clientId, draft.trim());
      if (value.some((m) => m.id === page.id)) toast.info(`${page.name} is already mentioned.`);
      else onChange([...value, { id: page.id, name: page.name }]);
      setDraft("");
    } catch (error) {
      toast.error("Page not found", { description: ApiError.isApiError(error) ? error.message : "Paste the Page link, e.g. facebook.com/page-name." });
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className={box}>
      <div className={head}>
        <AtSign className="size-3.5 text-[#1877F2]" />
        <h3 className="text-[13px] font-semibold text-[#172044]">Facebook: mention Pages</h3>
      </div>
      <div className="space-y-2 p-3.5">
        <div className="flex gap-2">
          <input className={input} value={draft} placeholder="facebook.com/page-name or @username" onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), void find())} />
          <button type="button" onClick={() => void find()} disabled={busy || !draft.trim()} className="inline-flex h-8 items-center gap-1 rounded-sm border border-[#D7DEE8] px-3 text-[12px] font-semibold text-[#24365A] hover:bg-slate-50 disabled:opacity-50">
            {busy && <Loader2 className="size-3 animate-spin" />}Find Page
          </button>
        </div>
        {value.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {value.map((m) => (
              <span key={m.id} className={chip}>@{m.name}<button type="button" aria-label={`Remove ${m.name}`} onClick={() => onChange(value.filter((v) => v.id !== m.id))}><X className="size-3" /></button></span>
            ))}
          </div>
        )}
        <p className="text-[11px] text-[#7A87A0]">Write &quot;@Page name&quot; in the caption where you want the mention; mentions not found in the text are added at the end. On Facebook the name becomes a link to the Page. Only public Pages can be mentioned, not personal profiles. Instagram and LinkedIn keep the plain text.</p>
      </div>
    </section>
  );
}

/** LinkedIn: mention company pages. Type "@Page name" in the caption to place it; otherwise it is added at the end. */
export function LinkedInMentions({ companyId, clientId, value, onChange }: { companyId: string | null; clientId: string | null; value: LinkedInMentionPick[]; onChange: (next: LinkedInMentionPick[]) => void }) {
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const find = async () => {
    if (!companyId || !clientId || !draft.trim()) return;
    if (value.length >= 5) return toast.error("Mention at most 5 pages.");
    setBusy(true);
    try {
      const page = await integrationsApi.findLinkedInOrganization(companyId, clientId, draft.trim());
      if (value.some((m) => m.urn === page.urn)) toast.info(`${page.name} is already mentioned.`);
      else onChange([...value, { urn: page.urn, name: page.name }]);
      setDraft("");
    } catch (error) {
      toast.error("Page not found", { description: ApiError.isApiError(error) ? error.message : "Paste the company page link, e.g. linkedin.com/company/name." });
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className={box}>
      <div className={head}>
        <AtSign className="size-3.5 text-[#0A66C2]" />
        <h3 className="text-[13px] font-semibold text-[#172044]">LinkedIn: mention company pages</h3>
      </div>
      <div className="space-y-2 p-3.5">
        <div className="flex gap-2">
          <input className={input} value={draft} placeholder="linkedin.com/company/page-name" onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), void find())} />
          <button type="button" onClick={() => void find()} disabled={busy || !draft.trim()} className="inline-flex h-8 items-center gap-1 rounded-sm border border-[#D7DEE8] px-3 text-[12px] font-semibold text-[#24365A] hover:bg-slate-50 disabled:opacity-50">
            {busy && <Loader2 className="size-3 animate-spin" />}Find page
          </button>
        </div>
        {value.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {value.map((m) => (
              <span key={m.urn} className={chip}>@{m.name}<button type="button" aria-label={`Remove ${m.name}`} onClick={() => onChange(value.filter((v) => v.urn !== m.urn))}><X className="size-3" /></button></span>
            ))}
          </div>
        )}
        <p className="text-[11px] text-[#7A87A0]">Write &quot;@Page name&quot; in the caption where you want the mention; mentions not found in the text are added at the end. The page gets a notification. LinkedIn does not let apps mention people.</p>
      </div>
    </section>
  );
}
