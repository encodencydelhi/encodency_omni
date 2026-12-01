"use client";
import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { CheckCircle2, FileCheck2, RefreshCw } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  Notice,
  Skeleton,
  x,
} from "@/features/admin/x/components/ui";
import { env } from "@/config/env";
import { message, record, string } from "./growth-api";

async function publicRequest(token: string, body?: unknown) {
  const response = await fetch(
    `${env.apiBaseUrl}/public/workspace-shares/${encodeURIComponent(token)}${body ? "/decision" : ""}`,
    {
      method: body ? "POST" : "GET",
      credentials: "omit",
      cache: "no-store",
      referrerPolicy: "no-referrer",
      headers: {
        Accept: "application/json",
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    },
  );
  const raw = await response.json().catch(() => ({})),
    data = record(raw);
  if (!response.ok)
    throw new Error(
      Array.isArray(data.message)
        ? data.message.join(" ")
        : string(data.message) ||
            "This link is unavailable. Ask your team for a fresh link.",
    );
  return record(data.data ?? data);
}
export function PublicReview({ token }: { token: string }) {
  const [data, setData] = useState<Record<string, unknown> | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [name, setName] = useState(""),
    [feedback, setFeedback] = useState(""),
    [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true;
    publicRequest(token)
      .then((result) => {
        if (active) setData(result);
      })
      .catch((cause) => {
        if (active) setError(message(cause));
      });
    return () => {
      active = false;
    };
  }, [token, reload]);
  const decide = useCallback(
    async (decision: string) => {
      if (!name.trim() || busy) return;
      setBusy(true);
      setError("");
      try {
        await publicRequest(token, {
          decision,
          reviewerName: name.trim(),
          feedback: feedback.trim(),
        });
        const result = await publicRequest(token);
        setData(result);
      } catch (cause) {
        setError(message(cause));
      } finally {
        setBusy(false);
      }
    },
    [token, name, feedback, busy],
  );
  const snapshot = record(data?.snapshot),
    report = record(data?.report),
    variants = Array.isArray(snapshot.variants)
      ? snapshot.variants.map(record)
      : [],
    media = Array.isArray(snapshot.media) ? snapshot.media.map(record) : [],
    campaigns = Array.isArray(report.campaigns)
      ? report.campaigns.map(record)
      : [],
    posts = Array.isArray(report.approvedPosts)
      ? report.approvedPosts.map(record)
      : [];
  return (
    <main className="min-h-dvh bg-[#F6F8FB] px-4 py-8 text-[#24324F] sm:py-12">
      <div className="mx-auto max-w-[900px] space-y-4">
        <header className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-xl bg-[#0F1B3D] text-white">
            <FileCheck2 className="size-5" />
          </span>
          <div>
            <p className="text-xs text-[#6B7890]">Client workspace</p>
            <h1 className="text-xl font-semibold text-[#0F1B3D]">
              {string(data?.clientName) || "Shared review"}
            </h1>
          </div>
        </header>
        {error && (
          <Notice
            tone="red"
            title="Link could not continue"
            actions={
              <Button
                size="sm"
                icon={RefreshCw}
                onClick={() => {
                  setError("");
                  setReload((v) => v + 1);
                }}
              >
                Refresh
              </Button>
            }
          >
            {error}
          </Notice>
        )}
        {!data && !error ? (
          <div role="status" aria-label="Loading shared workspace">
            <Skeleton className="h-60 w-full" />
          </div>
        ) : data ? (
          <>
            <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <h2 className="text-sm font-semibold">{string(data.label)}</h2>
                <p className="mt-1 text-xs text-[#6B7890]">
                  Link expires{" "}
                  {new Date(string(data.expiresAt)).toLocaleString("en-IN")}
                </p>
              </div>
              <Badge tone="blue">
                {data.kind === "approval" ? "Content review" : "Live report"}
              </Badge>
            </Card>
            {data.kind === "approval" ? (
              <>
                <Card className="space-y-4 p-4 sm:p-6">
                  <h2 className="text-lg font-semibold">
                    {string(snapshot.title) || "Content preview"}
                  </h2>
                  <p className="whitespace-pre-wrap break-words text-sm leading-7">
                    {string(snapshot.content)}
                  </p>
                  {variants.map((variant, i) => (
                    <details key={i}>
                      <summary className="cursor-pointer text-xs font-semibold text-blue-700">
                        {string(variant.channel).replaceAll("_", " ")} version
                      </summary>
                      <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-7">
                        {string(variant.content)}
                      </p>
                    </details>
                  ))}
                  {media.map((asset, i) => {
                    const url = string(asset.url);
                    if (!/^https:\/\//i.test(url)) return null;
                    return asset.type === "VIDEO" ? (
                      <video
                        key={i}
                        src={url}
                        controls
                        preload="metadata"
                        className="max-h-[520px] w-full rounded-lg"
                      />
                    ) : (
                      <Image
                        unoptimized
                        width={1200}
                        height={800}
                        key={i}
                        src={url}
                        alt={`Content attachment ${i + 1}`}
                        referrerPolicy="no-referrer"
                        className="max-h-[520px] w-full rounded-lg object-contain"
                      />
                    );
                  })}
                </Card>
                {data.stale === true ? (
                  <Notice tone="amber" title="This draft has changed">
                    This link shows an earlier revision. Ask the team for a
                    fresh link before approving.
                  </Notice>
                ) : data.decision ? (
                  <Notice
                    tone="green"
                    title={
                      data.decision === "approved"
                        ? "Approval recorded"
                        : "Changes requested"
                    }
                    icon={CheckCircle2}
                  >
                    <p>
                      {string(data.reviewerName)}:{" "}
                      {string(data.feedback) ||
                        "Your feedback has been recorded."}
                    </p>
                    <p className="mt-1">
                      The team will complete its review in Content Studio.
                    </p>
                  </Notice>
                ) : (
                  <Card className="space-y-4 p-4 sm:p-6">
                    <h2 className="text-sm font-semibold">Your feedback</h2>
                    <label className="block text-xs font-medium">
                      Your name
                      <input
                        className={`${x.input} mt-1`}
                        value={name}
                        maxLength={120}
                        disabled={busy}
                        onChange={(e) => setName(e.target.value)}
                        autoComplete="name"
                      />
                    </label>
                    <label className="block text-xs font-medium">
                      Feedback
                      <textarea
                        className={`${x.textarea} mt-1`}
                        rows={4}
                        maxLength={2000}
                        aria-label="Feedback"
                        value={feedback}
                        disabled={busy}
                        onChange={(e) => setFeedback(e.target.value)}
                        placeholder="Required when requesting changes"
                      />
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="primary"
                        disabled={!name.trim() || busy}
                        loading={busy}
                        onClick={() => void decide("approved")}
                      >
                        Approve this revision
                      </Button>
                      <Button
                        disabled={!name.trim() || !feedback.trim() || busy}
                        onClick={() => void decide("changes_requested")}
                      >
                        Request changes
                      </Button>
                    </div>
                    <p className="text-xs text-[#6B7890]">
                      Your decision applies to this saved revision. The team
                      controls final publishing.
                    </p>
                  </Card>
                )}
              </>
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-3">
                  {[
                    ["CRM leads", report.leads],
                    ["Published posts", report.publishedPosts],
                    ["Pending reviews", report.pendingApprovals],
                  ].map(([label, value]) => (
                    <Card key={String(label)} className="p-4">
                      <p className="text-xs text-[#6B7890]">{String(label)}</p>
                      <p className="mt-2 text-2xl font-semibold">
                        {typeof value === "number"
                          ? value.toLocaleString()
                          : "—"}
                      </p>
                    </Card>
                  ))}
                </div>
                <Card className="space-y-3 p-4">
                  <h2 className="text-sm font-semibold">Booked CRM revenue</h2>
                  {Object.entries(record(report.bookedRevenueByCurrency)).map(
                    ([currency, amount]) => (
                      <p key={currency} className="text-lg font-semibold">
                        {Number(amount).toLocaleString("en-IN", {
                          maximumFractionDigits: 2,
                        })}{" "}
                        {currency === "UNSPECIFIED"
                          ? "(currency not recorded)"
                          : currency}
                      </p>
                    ),
                  )}
                  {!Object.keys(record(report.bookedRevenueByCurrency))
                    .length && (
                    <p className="text-sm">
                      No linked won-deal value recorded.
                    </p>
                  )}
                  <p className="text-xs leading-5 text-[#6B7890]">
                    Won CRM deals linked to leads. Payment collection is not
                    verified. Currency totals are kept separate.
                  </p>
                  {report.partial === true && (
                    <Notice tone="amber" title="Partial report">
                      This workspace exceeds the portal’s record limit. Ask your
                      team for a full export.
                    </Notice>
                  )}
                </Card>
                <Card className="space-y-3 p-4">
                  <h2 className="text-sm font-semibold">Campaigns</h2>
                  {campaigns.length ? (
                    campaigns.map((c) => (
                      <div
                        key={string(c.id)}
                        className="flex flex-wrap justify-between gap-2 border-b border-[#EEF1F5] py-2 text-sm"
                      >
                        <span>{string(c.name)}</span>
                        <Badge>{string(c.status)}</Badge>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-[#6B7890]">
                      No campaigns recorded.
                    </p>
                  )}
                </Card>
                <Card className="space-y-4 p-4">
                  <h2 className="text-sm font-semibold">
                    Recently approved content
                  </h2>
                  {posts.length ? (
                    posts.map((post) => (
                      <article
                        key={string(post.id)}
                        className="space-y-2 border-b border-[#EEF1F5] pb-3"
                      >
                        <h3 className="text-sm font-medium">
                          {string(post.title) || "Approved content"}
                        </h3>
                        <p className="whitespace-pre-wrap break-words text-xs leading-6">
                          {string(post.content)}
                        </p>
                      </article>
                    ))
                  ) : (
                    <p className="text-xs text-[#6B7890]">
                      No approved content yet.
                    </p>
                  )}
                </Card>
                <p className="text-xs text-[#6B7890]">
                  Updated{" "}
                  {new Date(string(report.generatedAt)).toLocaleString("en-IN")}{" "}
                  ·{" "}
                  <button
                    className="text-blue-700 underline"
                    onClick={() => setReload((v) => v + 1)}
                  >
                    Refresh report
                  </button>
                </p>
              </>
            )}
          </>
        ) : null}
        <footer className="pt-2 text-center text-xs text-[#6B7890]">
          Shared through Media360 · Keep this private link with its intended
          reviewers.
        </footer>
      </div>
    </main>
  );
}
