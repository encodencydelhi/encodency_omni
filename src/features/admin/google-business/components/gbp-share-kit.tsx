"use client";

import { useEffect, useMemo, useState } from "react";
import { Copy, Download, ExternalLink, Loader2, Mail, MessageCircle, Printer, QrCode, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils/cn";
import { gbpRepository } from "../data/repository";
import { useLocationScope } from "../data/hooks";
import { ALL_LOCATIONS } from "../data/selectors";
import { googleBusinessApi, type GbpShareKit } from "../live/google-business-api";
import { useGbp } from "../store/gbp-store";
import { Button, FormField, SelectMenu, gb } from "./ui";

type Target = "review" | "maps";

const COPY: Record<Target, { tab: string; headline: string; message: (name: string, url: string) => string }> = {
  review: {
    tab: "Get reviews",
    headline: "Scan to review us on Google",
    message: (name, url) => `Thank you for choosing ${name}! It would mean a lot if you could share your experience on Google: ${url}`,
  },
  maps: {
    tab: "Find us on Maps",
    headline: "Scan to find us on Google Maps",
    message: (name, url) => `Find ${name} on Google Maps: ${url}`,
  },
};

const digits = (value: string) => value.replace(/\D/g, "");

/**
 * QR codes and share links for a location: Google's own "write a review" link (to ask customers for reviews, e.g. on a
 * bill, standee or ad) and its Maps link. Download as PNG/SVG, print a poster, copy, or send through WhatsApp
 * (to anyone or one number), email, Facebook, LinkedIn, X or the phone's share sheet.
 */
export function ShareKitDialog({ open, onOpenChange, defaultLocationId }: { open: boolean; onOpenChange: (open: boolean) => void; defaultLocationId?: string }) {
  return open ? <ShareKitBody onOpenChange={onOpenChange} defaultLocationId={defaultLocationId} /> : null;
}

function ShareKitBody({ onOpenChange, defaultLocationId }: { onOpenChange: (open: boolean) => void; defaultLocationId?: string }) {
  const { locations } = useGbp();
  const { selected } = useLocationScope();
  const live = gbpRepository.mode === "live";
  const [locationId, setLocationId] = useState(defaultLocationId ?? (selected !== ALL_LOCATIONS ? selected : locations[0]?.locationId ?? ""));
  const [target, setTarget] = useState<Target>("review");
  const [kit, setKit] = useState<GbpShareKit | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [phone, setPhone] = useState("");
  const location = locations.find((item) => item.locationId === locationId);
  const name = kit?.title ?? location?.profile.title ?? "our business";

  useEffect(() => {
    if (!locationId) return;
    if (!live) {
      // Sample data: links only (QR images come from the backend in live mode).
      setKit({ resourceMappingId: locationId, title: location?.profile.title ?? null, reviewUrl: location?.newReviewUri ?? null, mapsUrl: location?.mapsUri ?? null, reviewQr: null, mapsQr: null });
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setKit(null);
    googleBusinessApi
      .getShareKit(locationId, controller.signal)
      .then(setKit)
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Google did not return the links.");
      })
      .finally(() => !controller.signal.aborted && setLoading(false));
    return () => controller.abort();
    // Refetch only when the location changes; the sample-mode fallback reads the location it had then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locationId, live]);

  const url = target === "review" ? kit?.reviewUrl ?? null : kit?.mapsUrl ?? null;
  const qr = target === "review" ? kit?.reviewQr ?? null : kit?.mapsQr ?? null;
  const message = url ? COPY[target].message(name, url) : "";
  const fileBase = useMemo(() => `${(name || "business").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${target === "review" ? "review" : "maps"}-qr`, [name, target]);
  const phoneDigits = digits(phone);
  const phoneOk = phoneDigits.length === 10 || (phoneDigits.length >= 11 && phoneDigits.length <= 15);
  const waNumber = phoneDigits.length === 10 ? `91${phoneDigits}` : phoneDigits;

  const download = (href: string, file: string) => {
    const a = document.createElement("a");
    a.href = href;
    a.download = file;
    a.click();
  };
  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${what} copied`);
    } catch {
      toast.error("Copy failed. Select the text and copy it yourself.");
    }
  };
  const openShare = (href: string) => window.open(href, "_blank", "noopener,noreferrer");
  const printPoster = () => {
    if (!qr) return;
    const win = window.open("", "_blank", "width=720,height=900");
    if (!win) {
      toast.error("Allow pop-ups to print the poster.");
      return;
    }
    const safe = (text: string) => text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
    win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${safe(name)} QR</title><style>body{font-family:Arial,sans-serif;text-align:center;margin:48px;color:#202124}h1{font-size:30px;margin:0 0 8px}p{font-size:18px;color:#5F6368;margin:0 0 28px}img{width:420px;height:420px}small{display:block;margin-top:20px;color:#80868B;font-size:13px;word-break:break-all}</style></head><body><h1>${safe(name)}</h1><p>${safe(COPY[target].headline)}</p><img src="${qr.png}" alt="QR code"><small>${safe(url ?? "")}</small><script>window.onload=function(){window.print()}<\/script></body></html>`);
    win.document.close();
  };

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-24px)] max-w-[680px] gap-0 p-0">
        <DialogHeader className="border-b border-[#E8EAED] px-5 py-4">
          <DialogTitle className="flex items-center gap-2 text-[15px] text-[#202124]">
            <QrCode className="size-4 text-[#1A73E8]" /> QR code and share links
          </DialogTitle>
          <DialogDescription className="text-[12.5px] text-[#5F6368]">Put the QR on bills, standees, ads or posters, or send the link to customers. The links come straight from Google.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 px-5 py-4">
          <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
            <FormField label="Location">
              <SelectMenu label="Location" size="md" fullWidth value={locationId} onChange={setLocationId} options={locations.map((item) => ({ value: item.locationId, label: item.profile.title, description: item.profile.address.locality }))} />
            </FormField>
            <div className="inline-flex rounded-lg border border-[#DADCE0] p-0.5">
              {(["review", "maps"] as Target[]).map((value) => (
                <button key={value} type="button" onClick={() => setTarget(value)} className={cn("h-8 rounded-md px-3 text-[12.5px] font-medium", target === value ? "bg-[#E8F0FE] text-[#1967D2]" : "text-[#5F6368] hover:bg-[#F1F3F4]", gb.focus)}>
                  {COPY[value].tab}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="flex h-48 items-center justify-center text-[12.5px] text-[#5F6368]">
              <Loader2 className="mr-2 size-4 animate-spin" /> Getting the links from Google…
            </div>
          ) : error ? (
            <p role="alert" className="rounded-lg bg-[#FCE8E6] px-3 py-2 text-[12.5px] text-[#C5221F]">{error}</p>
          ) : !url ? (
            <p className="rounded-lg bg-[#FEF7E0] px-3 py-2 text-[12.5px] text-[#B06000]">
              Google has not given a {target === "review" ? "review" : "Maps"} link for this location yet. This usually means the profile is not verified or not published on Maps.
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-[220px_1fr]">
              <div className="flex flex-col items-center gap-2">
                {qr ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={qr.png} alt={`QR code: ${COPY[target].headline}`} className="size-[200px] rounded-lg border border-[#E8EAED] bg-white p-2" />
                ) : (
                  <div className="grid size-[200px] place-items-center rounded-lg border border-dashed border-[#DADCE0] text-center text-[11.5px] text-[#80868B]">QR codes are made from live Google data</div>
                )}
                <p className="text-center text-[11.5px] text-[#5F6368]">{COPY[target].headline}</p>
              </div>

              <div className="min-w-0 space-y-3">
                <div className="flex items-center gap-2 rounded-lg border border-[#E8EAED] bg-[#F8F9FA] px-2.5 py-1.5">
                  <span className="min-w-0 flex-1 truncate text-[12px] text-[#3C4043]" title={url}>{url}</span>
                  <Button size="xs" variant="ghost" icon={Copy} onClick={() => void copy(url, "Link")}>Copy</Button>
                  <Button size="xs" variant="ghost" icon={ExternalLink} href={url} external>Open</Button>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="secondary" icon={Download} disabled={!qr} disabledReason="Available with live Google data" onClick={() => qr && download(qr.png, `${fileBase}.png`)}>PNG</Button>
                  <Button size="sm" variant="secondary" icon={Download} disabled={!qr} disabledReason="Available with live Google data" onClick={() => qr && download(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(qr.svg)}`, `${fileBase}.svg`)}>SVG (print)</Button>
                  <Button size="sm" variant="secondary" icon={Printer} disabled={!qr} disabledReason="Available with live Google data" onClick={printPoster}>Print poster</Button>
                </div>

                <div>
                  <p className="mb-1.5 text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[#5F6368]">Share</p>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="secondary" icon={MessageCircle} onClick={() => openShare(`https://wa.me/?text=${encodeURIComponent(message)}`)}>WhatsApp</Button>
                    <Button size="sm" variant="secondary" icon={Mail} onClick={() => openShare(`mailto:?subject=${encodeURIComponent(COPY[target].headline.replace("Scan to ", ""))}&body=${encodeURIComponent(message)}`)}>Email</Button>
                    <Button size="sm" variant="secondary" onClick={() => openShare(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`)}>Facebook</Button>
                    <Button size="sm" variant="secondary" onClick={() => openShare(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`)}>LinkedIn</Button>
                    <Button size="sm" variant="secondary" onClick={() => openShare(`https://twitter.com/intent/tweet?text=${encodeURIComponent(message)}`)}>X</Button>
                    {typeof navigator !== "undefined" && "share" in navigator && (
                      <Button size="sm" variant="secondary" icon={Share2} onClick={() => void navigator.share({ title: name, text: message, url }).catch(() => undefined)}>More…</Button>
                    )}
                    <Button size="sm" variant="ghost" icon={Copy} onClick={() => void copy(message, "Message")}>Copy message</Button>
                  </div>
                </div>

                <div className="rounded-lg border border-[#E8EAED] p-2.5">
                  <p className="mb-1.5 text-[12px] font-medium text-[#3C4043]">Send to one customer on WhatsApp</p>
                  <div className="flex gap-2">
                    <input className={cn(gb.input, "h-8 flex-1")} inputMode="tel" placeholder="Mobile number, e.g. 98XXXXXXXX" value={phone} onChange={(event) => setPhone(event.target.value.slice(0, 18))} />
                    <Button size="sm" variant="primary" icon={MessageCircle} disabled={!phoneOk} disabledReason="Enter a 10-digit mobile number (or one with country code)" onClick={() => openShare(`https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`)}>
                      Send
                    </Button>
                  </div>
                  <p className="mt-1 text-[11px] text-[#80868B]">Opens WhatsApp with the message ready; you press send there. 10-digit numbers are treated as India (+91).</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
