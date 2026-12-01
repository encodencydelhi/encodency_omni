"use client";
import { useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import { Button, Notice } from "@/features/admin/x/components/ui";
import { message, type Quote } from "./growth-api";
export function AiCreditPreview({
  identity,
  estimate,
  onGenerate,
  disabled = false,
}: {
  identity: string;
  estimate: () => Promise<Quote>;
  onGenerate: (quote: Quote) => Promise<void>;
  disabled?: boolean;
}) {
  const [preview, setPreview] = useState<{
      identity: string;
      quote: Quote;
    } | null>(null),
    [busy, setBusy] = useState<"quote" | "generate" | null>(null),
    [failure, setFailure] = useState<{
      identity: string;
      message: string;
    } | null>(null);
  const quote = preview?.identity === identity ? preview.quote : null;
  const error = failure?.identity === identity ? failure.message : "";
  const generation = useRef(0),
    mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const currentIdentity = useRef(identity);
  useEffect(() => {
    currentIdentity.current = identity;
    generation.current++;
  }, [identity]);
  const run = async (kind: "quote" | "generate") => {
    if (busy || disabled) return;
    const id = ++generation.current,
      captured = identity;
    setBusy(kind);
    setFailure(null);
    try {
      if (kind === "quote") {
        const result = await estimate();
        if (
          mounted.current &&
          id === generation.current &&
          captured === currentIdentity.current
        )
          setPreview({ identity: captured, quote: result });
      } else if (quote?.canGenerate) {
        await onGenerate(quote);
        if (mounted.current) setPreview(null);
      }
    } catch (cause) {
      if (mounted.current && captured === currentIdentity.current) {
        setFailure({ identity: captured, message: message(cause) });
        setPreview(null);
      }
    } finally {
      if (mounted.current) setBusy(null);
    }
  };
  return (
    <div className="space-y-3 rounded-[8px] border border-[#E4E9F0] bg-[#F8FAFC] p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          disabled={disabled || busy !== null}
          loading={busy === "quote"}
          onClick={() => void run("quote")}
        >
          Preview AI credits
        </Button>
        {quote && (
          <Button
            size="sm"
            variant="primary"
            icon={Sparkles}
            disabled={disabled || !quote.canGenerate || busy !== null}
            loading={busy === "generate"}
            onClick={() => void run("generate")}
          >
            Generate draft
          </Button>
        )}
        <span className="text-[11px] text-[#6B7890]">
          Preview is free. Generation uses credits.
        </span>
      </div>
      {quote && (
        <div role="status" className="text-[12px] leading-5 text-[#3C4A66]">
          <p>
            Upfront reservation for this draft:{" "}
            <strong>{quote.minimumCredits.toLocaleString()}</strong> credits ·
            Available:{" "}
            <strong>{quote.availableCredits.toLocaleString()}</strong>
            {quote.reservedCredits > 0 && (
              <>
                {" "}
                · Other pending requests:{" "}
                {quote.reservedCredits.toLocaleString()}
              </>
            )}
          </p>
          <p>
            Actual provider usage is settled after generation. Unused reserved
            credits become available again.
          </p>
          {!quote.canGenerate && (
            <p className="font-medium text-amber-800">
              This draft cannot fit the current balance. Try compact mode or{" "}
              <a className="underline" href="/admin/billing#ai-credits">
                check AI credits
              </a>
              .
            </p>
          )}
        </div>
      )}
      {error && (
        <Notice tone="red" title="AI request could not continue">
          {error}
        </Notice>
      )}
    </div>
  );
}
