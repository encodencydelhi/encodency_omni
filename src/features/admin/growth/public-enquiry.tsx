"use client";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { MessageCircle, Send, ShieldCheck } from "lucide-react";
import { env } from "@/config/env";
import { record, string } from "./growth-api";
interface PublicConfig {
  greeting: string;
  notice: string;
  faqs: { q: string; a: string }[];
  aiReplies: boolean;
}
interface ChatRow {
  id: string;
  role: "visitor" | "assistant";
  text: string;
}
export function PublicEnquiry({ widgetKey }: { widgetKey: string }) {
  const [origin, setOrigin] = useState(""),
    [config, setConfig] = useState<PublicConfig | null>(null),
    [question, setQuestion] = useState(""),
    [lastQuestion, setLastQuestion] = useState(""),
    [messages, setMessages] = useState<ChatRow[]>([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [name, setName] = useState(""),
    [email, setEmail] = useState(""),
    [phone, setPhone] = useState(""),
    [consent, setConsent] = useState(false),
    [success, setSuccess] = useState(""),
    [submissionKey, setSubmissionKey] = useState(() => crypto.randomUUID()),
    [website, setWebsite] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const request = useCallback(
    async (path: string, body?: unknown, signal?: AbortSignal) => {
      const response = await fetch(
        `${env.apiBaseUrl}/public/enquiry-widgets/${encodeURIComponent(widgetKey)}${path}`,
        {
          method: body ? "POST" : "GET",
          credentials: "omit",
          cache: "no-store",
          referrerPolicy: "no-referrer",
          signal,
          headers: {
            Accept: "application/json",
            ...(body ? { "Content-Type": "application/json" } : {}),
          },
          body: body ? JSON.stringify(body) : undefined,
        },
      );
      const raw = record(await response.json().catch(() => ({})));
      if (!response.ok)
        throw new Error(
          Array.isArray(raw.message)
            ? raw.message.join(" ")
            : string(raw.message) ||
                "The assistant is temporarily unavailable.",
        );
      return record(raw.data ?? raw);
    },
    [widgetKey],
  );
  useEffect(() => {
    const listen = (event: MessageEvent) => {
      if (
        event.source === window.parent &&
        event.data?.type === "media360-widget:init" &&
        /^https?:\/\//.test(event.origin)
      )
        setOrigin(event.origin);
    };
    window.addEventListener("message", listen);
    if (window.parent !== window) {
      window.parent.postMessage({ type: "media360-widget:ready" }, "*");
    } else queueMicrotask(() => setOrigin(window.location.origin));
    return () => window.removeEventListener("message", listen);
  }, []);
  useEffect(() => {
    if (!origin) return;
    const controller = new AbortController();
    void request(
      `?origin=${encodeURIComponent(origin)}`,
      undefined,
      controller.signal,
    )
      .then((data) => {
        if (controller.signal.aborted) return;
        const faqs = Array.isArray(data.faqs)
          ? data.faqs
              .map(record)
              .filter(
                (row) => typeof row.q === "string" && typeof row.a === "string",
              )
              .map((row) => ({ q: string(row.q), a: string(row.a) }))
          : [];
        setConfig({
          greeting: string(data.greeting),
          notice: string(data.notice),
          faqs,
          aiReplies: data.aiReplies === true,
        });
        setError("");
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setError(
            error instanceof Error
              ? error.message
              : "The assistant could not load.",
          );
      });
    return () => controller.abort();
  }, [origin, request]);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [messages.length]);
  const ask = async (event: FormEvent) => {
    event.preventDefault();
    if (!question.trim() || busy) return;
    setBusy(true);
    setError("");
    const typed = question.trim();
    setLastQuestion(typed);
    setQuestion("");
    setMessages((rows) => [
      ...rows,
      { id: crypto.randomUUID(), role: "visitor", text: typed },
    ]);
    try {
      const data = await request("/ask", { origin, question: typed });
      setMessages((rows) => [
        ...rows,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          text: string(data.answer),
        },
      ]);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  };
  const enquire = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const data = await request("/enquiries", {
        origin,
        question:
          lastQuestion || question || "Please contact me about your services.",
        name,
        email: email || undefined,
        phone: phone || undefined,
        consent,
        submissionKey,
        website,
      });
      setSuccess(string(data.message));
      setSubmissionKey(crypto.randomUUID());
      setName("");
      setEmail("");
      setPhone("");
      setConsent(false);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Your enquiry could not be saved.",
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <main
      className="min-h-dvh bg-slate-50 p-3 text-slate-900 sm:p-4"
      data-testid="public-enquiry"
    >
      <section className="mx-auto max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <header className="flex items-center gap-3 border-b bg-blue-600 px-5 py-4 text-white">
          <MessageCircle className="size-6" />
          <div>
            <h1 className="text-sm font-semibold">
              Business enquiry assistant
            </h1>
            <p className="mt-1 text-xs text-blue-100">
              Answers from published business facts
            </p>
          </div>
        </header>
        <div className="space-y-4 p-5">
          {!origin ? (
            <p className="text-sm text-slate-500">
              Connect this assistant from an approved website.
            </p>
          ) : !config && !error ? (
            <p className="text-sm text-slate-500">
              Loading business information…
            </p>
          ) : null}
          {config && (
            <>
              <p className="text-sm font-medium">{config.greeting}</p>
              <div className="flex max-h-24 flex-wrap gap-2 overflow-y-auto">
                {config.faqs.slice(0, 6).map((faq, index) => (
                  <button
                    type="button"
                    key={index}
                    className="rounded-full border border-blue-100 bg-blue-50 px-3 py-1.5 text-left text-xs text-blue-800"
                    onClick={() => setQuestion(faq.q)}
                  >
                    {faq.q}
                  </button>
                ))}
              </div>
              <div
                className="max-h-64 space-y-3 overflow-y-auto"
                aria-live="polite"
              >
                {messages.map((row) => (
                  <p
                    key={row.id}
                    className={`max-w-[95%] whitespace-pre-wrap break-words rounded-xl px-3 py-2.5 text-sm leading-6 ${row.role === "visitor" ? "ml-auto bg-blue-50 text-blue-950" : "bg-slate-100 text-slate-700"}`}
                  >
                    {row.text}
                  </p>
                ))}
                <div ref={end} />
              </div>
              <form className="flex gap-2" onSubmit={ask}>
                <input
                  aria-label="Your question"
                  className="min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm outline-none focus:border-blue-500"
                  maxLength={500}
                  minLength={2}
                  required
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="Ask about services or opening hours"
                />
                <button
                  type="submit"
                  aria-label="Ask question"
                  disabled={busy}
                  className="rounded-lg bg-blue-600 p-2.5 text-white disabled:opacity-50"
                >
                  <Send className="size-4" />
                </button>
              </form>
              <details className="border-t pt-4">
                <summary className="cursor-pointer text-sm font-semibold text-blue-700">
                  Ask the team to contact me
                </summary>
                <form onSubmit={enquire} className="mt-4 space-y-3">
                  <label className="block text-xs">
                    Name
                    <input
                      required
                      maxLength={120}
                      autoComplete="name"
                      className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </label>
                  <label className="block text-xs">
                    Email
                    <input
                      type="email"
                      maxLength={120}
                      autoComplete="email"
                      className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </label>
                  <label className="block text-xs">
                    Phone
                    <input
                      type="tel"
                      maxLength={30}
                      minLength={6}
                      autoComplete="tel"
                      className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </label>
                  <p className="text-[11px] text-slate-500">
                    Provide an email address or phone number.
                  </p>
                  <label
                    className="absolute -left-[10000px]"
                    aria-hidden="true"
                  >
                    Website
                    <input
                      tabIndex={-1}
                      autoComplete="off"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                    />
                  </label>
                  <label className="flex items-start gap-2 text-xs leading-5">
                    <input
                      type="checkbox"
                      required
                      className="mt-1"
                      checked={consent}
                      onChange={(e) => setConsent(e.target.checked)}
                    />
                    I agree that this business can contact me about this
                    enquiry. This is not marketing consent.
                  </label>
                  <button
                    type="submit"
                    disabled={busy || !consent || (!email && !phone)}
                    className="w-full rounded-lg bg-blue-600 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    Submit enquiry
                  </button>
                </form>
              </details>
            </>
          )}
          {error && (
            <p
              role="alert"
              className="rounded-lg bg-red-50 p-3 text-xs leading-5 text-red-800"
            >
              {error}
            </p>
          )}
          {success && (
            <p
              role="status"
              className="rounded-lg bg-emerald-50 p-3 text-xs leading-5 text-emerald-800"
            >
              {success}
            </p>
          )}
          <footer className="flex items-start gap-2 border-t pt-3 text-[10px] leading-5 text-slate-400">
            <ShieldCheck className="mt-1 size-3 shrink-0" />
            {config?.notice ||
              "The business controls which information is published here."}
          </footer>
        </div>
      </section>
    </main>
  );
}
