"use client";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Clock3,
  Coins,
  Globe2,
  MessageCircle,
  RefreshCw,
  Recycle,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/features/auth/components/auth-provider";
import { adminSearchApi } from "@/features/admin/shell/admin-search-api";
import {
  Button,
  Card,
  Notice,
  EmptyState,
  x,
} from "@/features/admin/x/components/ui";
import {
  growthNextApi,
  type GrowthNextApi,
  type GrowthPolicy,
  type BudgetState,
  type PublishedPost,
  type ReuseArtifact,
  type ThreadData,
} from "./growth-next-api";
import { moneyMinor, parseLedgerCsv, widgetEmbed } from "./growth-next-utils";
import type { Quote, Workspace } from "./growth-api";
export type NextTool =
  "budget" | "widget" | "validity" | "costs" | "profit" | "threads" | "reuse";
const DETAILS: Record<
  NextTool,
  { title: string; description: string; icon: typeof Coins }
> = {
  budget: {
    title: "Client AI budget",
    description:
      "Control this client’s share of company credits. Pending requests count toward the cap.",
    icon: Coins,
  },
  widget: {
    title: "Website enquiry assistant",
    description:
      "Publish selected business facts, answer visitors and capture enquiries in CRM.",
    icon: Globe2,
  },
  validity: {
    title: "Fact validity",
    description:
      "Keep saved facts for reference while excluding expired sections from AI context.",
    icon: ShieldCheck,
  },
  costs: {
    title: "Campaign spend",
    description:
      "Record actual spend and compare it with explicitly attributed leads.",
    icon: Coins,
  },
  profit: {
    title: "Client profitability",
    description:
      "Bring recorded revenue, delivery costs and team time into one view.",
    icon: Clock3,
  },
  threads: {
    title: "Conversation inbox",
    description:
      "Read full retained WhatsApp conversations and review replies before queuing them.",
    icon: MessageCircle,
  },
  reuse: {
    title: "Content reuse",
    description:
      "Use recorded post performance to choose content and prepare fresh drafts.",
    icon: Recycle,
  },
};
const errorText = (error: unknown) =>
  error instanceof Error
    ? error.message
    : "This request could not be completed.";
const field = "space-y-1.5 text-xs font-medium text-slate-600";
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className={field}>
      <span className="block">{label}</span>
      {children}
    </label>
  );
}
function ErrorBox({ error }: { error: unknown }) {
  return error ? (
    <div
      role="alert"
      className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
    >
      {errorText(error)}
    </div>
  ) : null;
}
type Props = {
  api: GrowthNextApi;
  queryKey: readonly unknown[];
  can: (cap: string) => boolean;
  workspace: Workspace;
};
export function GrowthNextTools({
  tool,
  companyId,
  clientId,
  workspace,
}: {
  tool: NextTool;
  companyId: string;
  clientId: string;
  workspace: Workspace;
}) {
  const { user } = useAuth(),
    userId = user?.id,
    api = useMemo(
      () => growthNextApi(companyId, clientId),
      [companyId, clientId],
    ),
    queryKey = useMemo(
      () => ["growth-next", userId, companyId, clientId] as const,
      [userId, companyId, clientId],
    );
  const access = useQuery({
    queryKey: ["admin-search-access", companyId, user?.id],
    queryFn: ({ signal }) => adminSearchApi.access(companyId, signal),
    staleTime: 0,
    enabled: Boolean(user?.id),
  });
  const can = useCallback(
    (cap: string) =>
      (access.data?.clientCapabilities?.[clientId] ?? []).includes(cap),
    [access.data, clientId],
  );
  const detail = DETAILS[tool],
    Icon = detail.icon,
    props = { api, queryKey, can, workspace };
  return (
    <div className="space-y-4" data-testid={`growth-next-${tool}`}>
      <Card className="flex items-start gap-3 p-5">
        <span className="rounded-xl bg-blue-50 p-2.5 text-blue-600">
          <Icon className="size-5" />
        </span>
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            {detail.title}
          </h2>
          <p className="mt-1 text-sm text-slate-500">{detail.description}</p>
        </div>
      </Card>
      {access.isError && <ErrorBox error={access.error} />}
      {tool === "budget" ? (
        <Budget {...props} />
      ) : tool === "widget" || tool === "validity" ? (
        <Policy {...props} tool={tool} />
      ) : tool === "costs" || tool === "profit" ? (
        <Costs {...props} profit={tool === "profit"} />
      ) : tool === "threads" ? (
        <Threads {...props} />
      ) : (
        <Reuse {...props} />
      )}
    </div>
  );
}
function useWork<T>(
  props: Pick<Props, "queryKey">,
  fn: (value: T) => Promise<unknown>,
  message = "Saved",
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      toast.success(message);
      void client.invalidateQueries({ queryKey: props.queryKey });
    },
    onError: (error) => toast.error(errorText(error)),
  });
}
function Budget(props: Props) {
  const q = useQuery({
    queryKey: [...props.queryKey, "budget"],
    queryFn: ({ signal }) => props.api.budget(signal),
  });
  return (
    <>
      <ErrorBox error={q.error} />
      {q.isPending ? (
        <Card className="p-5 text-sm text-slate-500">
          Loading credit usage…
        </Card>
      ) : q.data ? (
        <BudgetEditor key={q.data.policy.revision} {...props} data={q.data} />
      ) : null}
    </>
  );
}
function BudgetEditor(props: Props & { data: BudgetState }) {
  const { data } = props,
    [limit, setLimit] = useState(data.policy.aiMonthlyLimit?.toString() ?? ""),
    [warning, setWarning] = useState(data.policy.warningPercent.toString()),
    save = useWork(props, (event: FormEvent) => {
      event.preventDefault();
      return props.api.saveBudget({
        aiMonthlyLimit: limit === "" ? null : Number(limit),
        warningPercent: Number(warning),
        expectedRevision: data.policy.revision,
      });
    });
  const available =
    data.budget.available === null
      ? data.company.remaining.aiTokens
      : Math.min(data.company.remaining.aiTokens, data.budget.available);
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          ["Used this month", data.budget.used],
          ["Pending reservations", data.budget.reserved],
          ["Available for this client", available],
        ].map(([label, value]) => (
          <Card className="p-5" key={label}>
            <p className="text-xs text-slate-500">{label}</p>
            <p className="mt-2 text-2xl font-semibold text-slate-900">
              {Number(value).toLocaleString("en-IN")}
            </p>
          </Card>
        ))}
      </div>
      {data.budget.warning && (
        <Notice tone="amber" title="Client budget threshold reached">
          Review this client’s usage and pending requests before increasing the
          cap.
        </Notice>
      )}
      <Card className="p-5">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate(event);
          }}
          className="space-y-4"
        >
          <div className="grid max-w-2xl gap-4 sm:grid-cols-2">
            <Field label="Monthly client allowance (blank = company balance)">
              <input
                className={x.input}
                type="number"
                min="0"
                max="2147483647"
                value={limit}
                onChange={(e) => setLimit(e.target.value)}
                disabled={!props.can("billing:write")}
              />
            </Field>
            <Field label="Warn at (%)">
              <input
                className={x.input}
                type="number"
                min="1"
                max="100"
                required
                value={warning}
                onChange={(e) => setWarning(e.target.value)}
                disabled={!props.can("billing:write")}
              />
            </Field>
          </div>
          <p className="text-xs leading-5 text-slate-500">
            Resets{" "}
            {new Date(data.budget.to).toLocaleString("en-IN", {
              timeZone: "UTC",
            })}{" "}
            UTC. The company plan remains the overall limit. Unresolved
            reservations stay reserved across months. Older unattributed usage
            cannot be assigned to a client automatically.
          </p>
          <ErrorBox error={save.error} />
          <Button
            type="submit"
            disabled={!props.can("billing:write") || save.isPending}
          >
            Save client budget
          </Button>
        </form>
      </Card>
    </>
  );
}
function Policy(props: Props & { tool: "widget" | "validity" }) {
  const q = useQuery({
    queryKey: [...props.queryKey, "policy"],
    queryFn: ({ signal }) => props.api.policy(signal),
  });
  return (
    <>
      <ErrorBox error={q.error} />
      {q.isPending ? (
        <Card className="p-5 text-sm">Loading settings…</Card>
      ) : q.data ? (
        props.tool === "widget" ? (
          <WidgetEditor key={q.data.revision} {...props} policy={q.data} />
        ) : (
          <ValidityEditor key={q.data.revision} {...props} policy={q.data} />
        )
      ) : null}
    </>
  );
}
const SECTIONS = [
  ["about", "About the business"],
  ["services", "Services and prices"],
  ["hours", "Opening hours"],
  ["serviceAreas", "Service areas"],
  ["offers", "Current offers"],
  ["faqs", "FAQs"],
  ["contact", "Contact information"],
] as const;
function ValidityEditor(props: Props & { policy: GrowthPolicy }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const [dates, setDates] = useState<Record<string, string>>(
    Object.fromEntries(
      Object.entries(props.policy.factValidity).map(([key, value]) => [
        key,
        new Date(value).toISOString().slice(0, 16),
      ]),
    ),
  );
  const save = useWork(props, (event: FormEvent) => {
    event.preventDefault();
    return props.api.saveValidity({
      expectedRevision: props.policy.revision,
      factValidity: Object.fromEntries(
        Object.entries(dates)
          .filter(([, date]) => date)
          .map(([key, date]) => [key, new Date(date + "Z").toISOString()]),
      ),
    });
  });
  return (
    <Card className="p-5">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate(event);
        }}
        className="space-y-5"
      >
        <Notice tone="blue" title="Expiry applies to AI context">
          These dates are UTC. Saved Brain content stays editable. Expired
          sections are removed from AI input and the public enquiry assistant;
          related claims in other sections still need review.
        </Notice>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SECTIONS.map(([key, label]) => (
            <Field key={key} label={`${label} — valid until (UTC)`}>
              <input
                className={x.input}
                type="datetime-local"
                value={dates[key] ?? ""}
                disabled={!props.can("clients:write")}
                onChange={(e) => setDates({ ...dates, [key]: e.target.value })}
              />
              {dates[key] && Date.parse(dates[key] + "Z") <= now && (
                <span className="block text-xs text-amber-700">
                  Expired — excluded from AI
                </span>
              )}
            </Field>
          ))}
        </div>
        <ErrorBox error={save.error} />
        <Button
          type="submit"
          disabled={!props.can("clients:write") || save.isPending}
        >
          Save fact validity
        </Button>
      </form>
    </Card>
  );
}
function WidgetEditor(props: Props & { policy: GrowthPolicy }) {
  const initial = props.policy.widget,
    [enabled, setEnabled] = useState(initial.enabled ?? false),
    [aiReplies, setAiReplies] = useState(initial.aiReplies ?? false),
    [origins, setOrigins] = useState((initial.origins ?? []).join("\n")),
    [sections, setSections] = useState(initial.sections ?? ["faqs"]),
    [greeting, setGreeting] = useState(initial.greeting ?? "How can we help?");
  const save = useWork(props, (event: FormEvent) => {
    event.preventDefault();
    return props.api.saveWidget({
      enabled,
      aiReplies,
      origins: origins
        .split(/\n/)
        .map((v) => v.trim())
        .filter(Boolean),
      sections,
      greeting,
      expectedRevision: props.policy.revision,
    });
  });
  const enquiries = useQuery({
    queryKey: [...props.queryKey, "enquiries"],
    queryFn: ({ signal }) => props.api.enquiries(signal),
  });
  const embed =
    props.policy.widgetKey && typeof window !== "undefined"
      ? widgetEmbed(window.location.origin, props.policy.widgetKey)
      : "";
  return (
    <>
      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="p-5">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              save.mutate(event);
            }}
            className="space-y-4"
          >
            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={enabled}
                disabled={!props.can("clients:write")}
                onChange={(e) => setEnabled(e.target.checked)}
              />
              Enable website enquiries
            </label>
            <Field label="Greeting">
              <input
                required
                maxLength={200}
                className={x.input}
                value={greeting}
                onChange={(e) => setGreeting(e.target.value)}
              />
            </Field>
            <Field label="Allowed website origins — one per line">
              <textarea
                className={x.textarea}
                rows={3}
                placeholder="https://yourwebsite.com"
                value={origins}
                onChange={(e) => setOrigins(e.target.value)}
              />
            </Field>
            <fieldset className="space-y-2">
              <legend className="mb-2 text-xs font-medium text-slate-600">
                Select facts you approve for public display
              </legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {SECTIONS.filter(([key]) => key !== "contact").map(
                  ([key, label]) => (
                    <label
                      key={key}
                      className="flex items-center gap-2 text-xs"
                    >
                      <input
                        type="checkbox"
                        checked={sections.includes(key)}
                        onChange={(e) =>
                          setSections(
                            e.target.checked
                              ? [...sections, key]
                              : sections.filter((v) => v !== key),
                          )
                        }
                      />
                      {label}
                    </label>
                  ),
                )}
              </div>
            </fieldset>
            <label className="flex items-start gap-2 text-xs leading-5">
              <input
                className="mt-1"
                type="checkbox"
                checked={aiReplies}
                onChange={(e) => setAiReplies(e.target.checked)}
              />
              Use paid AI to select an answer when basic matching cannot help.
              Requires a client AI budget; capped at 100 selections per rolling
              day. Published answers are returned verbatim.
            </label>
            <ErrorBox error={save.error} />
            <Button
              type="submit"
              disabled={!props.can("clients:write") || save.isPending}
            >
              Save website assistant
            </Button>
          </form>
        </Card>
        <Card className="space-y-4 p-5">
          <h3 className="font-semibold text-slate-900">
            Install on your website
          </h3>
          <p className="text-sm leading-6 text-slate-500">
            Save the settings, then paste this iframe and handshake script into
            an approved website. Visitors can ask questions and explicitly
            request contact; submitting an enquiry does not grant marketing
            consent.
          </p>
          {embed ? (
            <>
              <textarea
                aria-label="Website embed code"
                readOnly
                className={`${x.textarea} font-mono text-[11px]`}
                rows={13}
                value={embed}
              />
              <Button
                size="sm"
                onClick={() =>
                  void navigator.clipboard
                    .writeText(embed)
                    .then(() => toast.success("Embed copied"))
                    .catch(() => toast.error("Select and copy the embed code."))
                }
              >
                Copy embed code
              </Button>
            </>
          ) : (
            <Notice tone="blue" title="Save settings to create an embed">
              The assistant starts disabled. Public facts must be reviewed
              before enabling.
            </Notice>
          )}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <span className="text-[10px] uppercase tracking-wider text-slate-500">
              Greeting preview
            </span>
            <p className="mt-2 text-sm font-medium text-slate-800">
              {greeting}
            </p>
            <p className="mt-3 text-xs text-slate-500">
              Ask a question · Leave an enquiry
            </p>
          </div>
        </Card>
      </div>
      <Card className="p-5">
        <h3 className="mb-3 text-sm font-semibold">Recent website enquiries</h3>
        <ErrorBox error={enquiries.error} />
        {enquiries.data?.items.length ? (
          enquiries.data.items.map((item) => (
            <div
              className="flex flex-wrap justify-between gap-2 border-t py-3 text-xs"
              key={item.id}
            >
              <span>
                {item.sourceOrigin} ·{" "}
                {new Date(item.createdAt).toLocaleString("en-IN")}
              </span>
              <a
                className="text-blue-600 underline"
                href={`/admin/crm/leads?leadId=${encodeURIComponent(item.leadId)}`}
              >
                Open CRM leads
              </a>
            </div>
          ))
        ) : (
          <p className="text-sm text-slate-500">
            No enquiries have been recorded yet.
          </p>
        )}
      </Card>
    </>
  );
}
function Costs(props: Props & { profit: boolean }) {
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7)),
    [kind, setKind] = useState("SPEND"),
    [amount, setAmount] = useState(""),
    [currency, setCurrency] = useState("INR"),
    [minutes, setMinutes] = useState("60"),
    [rate, setRate] = useState(""),
    [note, setNote] = useState(""),
    [campaign, setCampaign] = useState(""),
    [date, setDate] = useState(new Date().toISOString().slice(0, 10)),
    [csv, setCsv] = useState(""),
    [importError, setImportError] = useState(""),
    [key, setKey] = useState(() => crypto.randomUUID());
  const from = month + "-01T00:00:00.000Z",
    to = new Date(
      Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 1),
    ).toISOString(),
    q = useQuery({
      queryKey: [...props.queryKey, "ledger", month],
      queryFn: ({ signal }) => props.api.ledger(from, to, signal),
    });
  const save = useWork(props, async (event: FormEvent) => {
    event.preventDefault();
    await props.api.importLedger([
      {
        kind,
        amount: amount || "0",
        currency,
        occurredAt: date + "T12:00:00.000Z",
        note,
        campaignId: campaign || undefined,
        externalKey: key,
        ...(kind === "TIME"
          ? { minutes: Number(minutes), hourlyRate: rate }
          : {}),
      },
    ]);
    setKey(crypto.randomUUID());
    setAmount("");
    setNote("");
  });
  const upload = useWork(
    props,
    (rows: Record<string, unknown>[]) => props.api.importLedger(rows),
    "Import complete",
  );
  const voidEntry = useWork(
    props,
    (id: string) => props.api.voidEntry(id),
    "Entry voided",
  );
  let preview: Record<string, unknown>[] = [];
  try {
    if (csv.trim()) preview = parseLedgerCsv(csv);
  } catch {}
  return (
    <>
      <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
        <Field label="Reporting month (UTC)">
          <input
            type="month"
            className={x.input}
            value={month}
            required
            onChange={(e) => {
              if (e.target.value) setMonth(e.target.value);
            }}
          />
        </Field>
        <Button size="sm" icon={RefreshCw} onClick={() => void q.refetch()}>
          Refresh
        </Button>
      </Card>
      <ErrorBox error={q.error} />
      <div className="grid gap-3 lg:grid-cols-2">
        {q.data?.currencies.map((row) => (
          <Card key={row.currency} className="p-5">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">{row.currency}</h3>
              <span className="text-xs text-slate-500">
                {row.entryCount} recorded entries
              </span>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {[
                ["Revenue", row.revenueMinor],
                ["Costs", row.costMinor],
                ["Recorded margin", row.marginMinor],
              ].map(([label, value]) => (
                <div key={label}>
                  <p className="text-xs text-slate-500">{label}</p>
                  <p className="mt-1 break-words text-sm font-semibold">
                    {moneyMinor(value!, row.currency)}
                  </p>
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs text-slate-500">
              Team time: {row.minutes} minutes. Margin excludes any unrecorded
              costs, tax or revenue.
            </p>
          </Card>
        ))}
      </div>
      {!q.isPending && !q.error && !q.data?.currencies.length && (
        <Card>
          <EmptyState
            icon={Coins}
            title="No recorded amounts this month"
            description="Add or import actual amounts. Missing records are not treated as zero spend or zero revenue."
          />
        </Card>
      )}
      {!props.profit && q.data && (
        <Card className="overflow-x-auto p-5">
          <h3 className="mb-3 text-sm font-semibold">
            Actual recorded campaign spend
          </h3>
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead>
              <tr className="border-b text-slate-500">
                <th className="py-2">Campaign</th>
                <th>Spend</th>
                <th>Attributed leads</th>
                <th>Cost per lead</th>
              </tr>
            </thead>
            <tbody>
              {q.data.campaigns.map((row) => (
                <tr className="border-b" key={row.campaignId + row.currency}>
                  <td className="py-3">{row.name}</td>
                  <td>{moneyMinor(row.amountMinor, row.currency)}</td>
                  <td>{row.leads}</td>
                  <td>
                    {row.costPerLeadMinor === null
                      ? "Not available"
                      : moneyMinor(row.costPerLeadMinor, row.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-xs leading-5 text-slate-500">{q.data.note}</p>
        </Card>
      )}
      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="p-5">
          <h3 className="mb-4 text-sm font-semibold">Add a recorded amount</h3>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              save.mutate(event);
            }}
            className="space-y-4"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Entry type">
                <select
                  className={x.input}
                  value={kind}
                  onChange={(e) => setKind(e.target.value)}
                >
                  {[
                    ["SPEND", "Campaign spend"],
                    ["EXPENSE", "Delivery expense"],
                    ["REVENUE", "Recorded revenue"],
                    ["TIME", "Team time"],
                  ].map(([id, label]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Currency">
                <select
                  className={x.input}
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                >
                  {["INR", "USD", "EUR", "GBP", "AED"].map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
              </Field>
              {kind === "TIME" ? (
                <>
                  <Field label="Minutes">
                    <input
                      type="number"
                      className={x.input}
                      min="1"
                      max="1440"
                      required
                      value={minutes}
                      onChange={(e) => setMinutes(e.target.value)}
                    />
                  </Field>
                  <Field label="Hourly cost">
                    <input
                      className={x.input}
                      inputMode="decimal"
                      required
                      value={rate}
                      onChange={(e) => setRate(e.target.value)}
                    />
                  </Field>
                </>
              ) : (
                <Field label="Amount">
                  <input
                    className={x.input}
                    inputMode="decimal"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                  />
                </Field>
              )}
              <Field label="Date (UTC)">
                <input
                  className={x.input}
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </Field>
              <Field label="Related campaign (optional)">
                <select
                  className={x.input}
                  value={campaign}
                  onChange={(e) => setCampaign(e.target.value)}
                >
                  <option value="">Client only</option>
                  {props.workspace.campaigns.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Description or source reference">
              <input
                className={x.input}
                maxLength={500}
                required
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </Field>
            <ErrorBox error={save.error} />
            <Button
              type="submit"
              disabled={!props.can("billing:write") || save.isPending}
            >
              Save entry
            </Button>
          </form>
        </Card>
        <Card className="space-y-4 p-5">
          <h3 className="text-sm font-semibold">Import actual amounts</h3>
          <p className="text-xs leading-5 text-slate-500">
            CSV headers: kind, amount, currency, occurredAt, note, externalKey.
            Optional: campaignId, minutes, hourlyRate. Reuse each source row’s
            externalKey to prevent duplicate imports.
          </p>
          <input
            aria-label="Choose ledger CSV"
            type="file"
            accept=".csv,text/csv"
            disabled={!props.can("billing:write")}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                if (file.size > 500000) {
                  setImportError("CSV must be under 500 KB.");
                  return;
                }
                void file
                  .text()
                  .then((text) => {
                    try {
                      parseLedgerCsv(text);
                      setCsv(text);
                      setImportError("");
                    } catch (error) {
                      setImportError(errorText(error));
                      setCsv("");
                    }
                  })
                  .catch((error) => setImportError(errorText(error)));
              }
            }}
          />
          <ErrorBox error={importError || upload.error} />
          {preview.length > 0 && (
            <div className="rounded-lg bg-slate-50 p-3 text-xs">
              <p className="font-medium">
                {preview.length} rows ready for server validation
              </p>
              <p className="mt-2 break-words">
                First row: {String(preview[0]?.kind)} ·{" "}
                {String(preview[0]?.amount)} {String(preview[0]?.currency)} ·{" "}
                {String(preview[0]?.note)}
              </p>
            </div>
          )}
          <Button
            disabled={
              !props.can("billing:write") || !preview.length || upload.isPending
            }
            onClick={() => upload.mutate(preview)}
          >
            Import {preview.length || ""} entries
          </Button>
          <p className="text-xs text-slate-500">
            Imports commit together. A reused key with different details rejects
            the import.
          </p>
        </Card>
      </div>
      <Card className="overflow-x-auto p-5">
        <h3 className="mb-3 text-sm font-semibold">Recorded entries</h3>
        <ErrorBox error={voidEntry.error} />
        <table className="w-full min-w-[650px] text-left text-xs">
          <thead>
            <tr className="border-b text-slate-500">
              <th className="py-2">Date</th>
              <th>Type</th>
              <th>Description</th>
              <th>Amount</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {q.data?.items.map((row) => (
              <tr key={row.id} className="border-b">
                <td className="py-3">{row.occurredAt.slice(0, 10)}</td>
                <td>{row.kind}</td>
                <td className="max-w-xs truncate pr-4">{row.note}</td>
                <td>{moneyMinor(row.amountMinor, row.currency)}</td>
                <td>
                  {props.can("billing:write") && (
                    <Button
                      size="sm"
                      disabled={voidEntry.isPending}
                      onClick={() => voidEntry.mutate(row.id)}
                    >
                      Void entry
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {q.data?.hasMore && (
          <p className="mt-3 text-xs text-amber-700">
            Latest 200 entries shown. Totals include every active entry in the
            selected period.
          </p>
        )}
      </Card>
    </>
  );
}
function Threads(props: Props) {
  const [cursor, setCursor] = useState<string>(),
    [selected, setSelected] = useState("");
  const q = useQuery({
    queryKey: [...props.queryKey, "threads", cursor],
    queryFn: ({ signal }) => props.api.threads(cursor, signal),
  });
  return (
    <>
      <Notice tone="blue" title="Channel coverage">
        Full WhatsApp history uses retained provider messages and refreshes
        every 15 seconds while a conversation is open. Other channels remain
        available in Unified inbox as source snapshots.
      </Notice>
      <ErrorBox error={q.error} />
      <div className="grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
        <Card className="p-3">
          <div className="mb-2 flex items-center justify-between px-2">
            <h3 className="text-sm font-semibold">
              WhatsApp · {q.data?.mode ?? "…"}
            </h3>
            <button
              aria-label="Refresh conversations"
              onClick={() => void q.refetch()}
            >
              <RefreshCw className="size-4" />
            </button>
          </div>
          {q.data?.items.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`mb-1 w-full rounded-lg border px-3 py-3 text-left ${selected === item.id ? "border-blue-200 bg-blue-50" : "border-transparent hover:bg-slate-50"}`}
              onClick={() => setSelected(item.id)}
            >
              <span className="flex items-center justify-between gap-2 text-sm font-medium">
                <span className="truncate">
                  {item.contact?.name || item.contact?.phone || "Contact"}
                </span>
                {item.unreadCount > 0 && (
                  <span className="rounded-full bg-blue-600 px-2 text-[10px] text-white">
                    {item.unreadCount}
                  </span>
                )}
              </span>
              <span className="mt-1 block text-[11px] text-slate-500">
                {item.status} ·{" "}
                {item.lastMessageAt
                  ? new Date(item.lastMessageAt).toLocaleString("en-IN")
                  : "No messages yet"}
              </span>
            </button>
          ))}
          {!q.isPending && !q.error && !q.data?.items.length && (
            <p className="p-3 text-sm text-slate-500">
              No conversations in this provider mode.
            </p>
          )}
          <div className="mt-3 flex gap-2">
            {cursor && (
              <Button size="sm" onClick={() => setCursor(undefined)}>
                First page
              </Button>
            )}
            {q.data?.nextCursor && (
              <Button size="sm" onClick={() => setCursor(q.data!.nextCursor!)}>
                Next conversations
              </Button>
            )}
          </div>
        </Card>
        {selected ? (
          <Thread key={selected} {...props} id={selected} />
        ) : (
          <Card>
            <EmptyState
              icon={MessageCircle}
              title="Choose a conversation"
              description="Review the full retained thread, message status and service-window availability before replying."
            />
          </Card>
        )}
      </div>
    </>
  );
}
function Thread(props: Props & { id: string }) {
  const [body, setBody] = useState(""),
    [confirm, setConfirm] = useState(false),
    [key, setKey] = useState(() => crypto.randomUUID()),
    [older, setOlder] = useState<ThreadData["messages"]>([]),
    [olderCursor, setOlderCursor] = useState<string | null | undefined>();
  const q = useQuery({
    queryKey: [...props.queryKey, "thread", props.id],
    queryFn: ({ signal }) => props.api.thread(props.id, undefined, signal),
    refetchInterval: 15000,
  });
  const more = useMutation({
    mutationFn: () =>
      props.api.thread(
        props.id,
        olderCursor ?? q.data?.nextCursor ?? undefined,
      ),
    onSuccess: (data) => {
      setOlder((previous) => [...data.messages, ...previous]);
      setOlderCursor(data.nextCursor);
    },
    onError: (error) => toast.error(errorText(error)),
  });
  const read = useWork(
    props,
    () => props.api.markRead(props.id),
    "Marked read in this workspace",
  );
  const send = useWork(
    props,
    async (event: FormEvent) => {
      event.preventDefault();
      const result = await props.api.reply(props.id, {
        body,
        confirm,
        requestKey: key,
      });
      toast.info(result.note);
      setBody("");
      setConfirm(false);
      setKey(crypto.randomUUID());
    },
    "Reply queued",
  );
  const messages = [
    ...new Map(
      [...older, ...(q.data?.messages ?? [])].map((item) => [item.id, item]),
    ).values(),
  ];
  return (
    <Card className="min-w-0 p-5">
      <ErrorBox error={q.error} />
      {q.data && (
        <>
          <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-3">
            <div>
              <h3 className="text-sm font-semibold">
                {q.data.contact?.name ||
                  q.data.contact?.phone ||
                  "Conversation"}
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                {q.data.conversation.mode} ·{" "}
                {q.data.serviceWindowOpen
                  ? "Service window open"
                  : "Service window closed"}
              </p>
            </div>
            <Button
              size="sm"
              disabled={!props.can("integrations:write") || read.isPending}
              onClick={() => read.mutate()}
            >
              Mark read locally
            </Button>
          </div>
          <div className="my-4 max-h-[420px] space-y-3 overflow-y-auto">
            {q.data.nextCursor && olderCursor !== null && (
              <Button
                size="sm"
                disabled={more.isPending}
                onClick={() => more.mutate()}
              >
                Load older messages
              </Button>
            )}
            {messages.map((item) => (
              <div
                key={item.id}
                className={`max-w-[90%] rounded-xl p-3 ${item.direction.toUpperCase() === "OUTBOUND" ? "ml-auto bg-blue-50" : "bg-slate-100"}`}
              >
                <p className="whitespace-pre-wrap break-words text-sm leading-6">
                  {item.body ||
                    `[${item.kind.toLowerCase()} attachment — open WhatsApp for media]`}
                </p>
                <p className="mt-2 text-[10px] text-slate-500">
                  {new Date(item.createdAt).toLocaleString("en-IN")} ·{" "}
                  {item.status}
                  {item.failureCode ? ` · ${item.failureCode}` : ""}
                </p>
              </div>
            ))}
          </div>
          {!q.data.canReply && (
            <Notice tone="amber" title="Free-text reply unavailable">
              An open customer service window and a consenting, unsuppressed
              contact are required. Use the WhatsApp workspace for
              approved-template messages.
            </Notice>
          )}
          <form
            onSubmit={(event) => {
              event.preventDefault();
              send.mutate(event);
            }}
            className="mt-4 space-y-3"
          >
            <Field label="Reviewed reply">
              <textarea
                required
                maxLength={4096}
                rows={4}
                className={x.textarea}
                value={body}
                onChange={(e) => {
                  setBody(e.target.value);
                  setConfirm(false);
                }}
                disabled={!q.data.canReply || !props.can("integrations:write")}
              />
            </Field>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={confirm}
                onChange={(e) => setConfirm(e.target.checked)}
              />
              I reviewed this reply and want to queue it for this contact.
            </label>
            <ErrorBox error={send.error} />
            <Button
              type="submit"
              disabled={
                !confirm ||
                !body.trim() ||
                !q.data.canReply ||
                !props.can("integrations:write") ||
                send.isPending
              }
            >
              Queue reviewed reply
            </Button>
            <a
              className="ml-3 text-xs text-blue-600 underline"
              href="/admin/whatsapp"
            >
              Open WhatsApp
            </a>
          </form>
        </>
      )}
    </Card>
  );
}
function Reuse(props: Props) {
  const q = useQuery({
      queryKey: [...props.queryKey, "published"],
      queryFn: ({ signal }) => props.api.published(signal),
    }),
    [selected, setSelected] = useState<PublishedPost | null>(null);
  return (
    <>
      <ErrorBox error={q.error} />
      <div className="grid gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
        <Card className="p-4">
          <h3 className="mb-3 text-sm font-semibold">Published content</h3>
          <p className="mb-3 text-xs leading-5 text-slate-500">
            {q.data?.note}
          </p>
          {q.data?.items.map((item) => (
            <button
              key={item.id}
              onClick={() => setSelected(item)}
              className={`mb-2 w-full rounded-lg border p-3 text-left ${selected?.id === item.id ? "border-blue-300 bg-blue-50" : "border-slate-200 hover:bg-slate-50"}`}
            >
              <span className="text-[10px] text-slate-500">
                {item.channel} · {item.publishedAt?.slice(0, 10)}
              </span>
              <span className="my-2 block line-clamp-3 text-xs leading-5">
                {item.contentSnapshot}
              </span>
              <span className="text-[11px] font-medium text-blue-700">
                {item.metrics
                  ? `${item.metrics.engagements} recorded engagements`
                  : "Performance not recorded"}
              </span>
            </button>
          ))}
          {!q.isPending && !q.error && !q.data?.items.length && (
            <p className="text-sm text-slate-500">
              Publish content from Content Studio to start a reuse library.
            </p>
          )}
          {q.data?.hasMore && (
            <p className="text-xs text-amber-700">
              Showing the latest 100 published posts.
            </p>
          )}
        </Card>
        {selected ? (
          <ReuseEditor key={selected.id} {...props} post={selected} />
        ) : (
          <Card>
            <EmptyState
              icon={Recycle}
              title="Choose a published post"
              description="Record a performance snapshot or create a fresh suggestion with a credit preview."
            />
          </Card>
        )}
      </div>
    </>
  );
}
function ReuseEditor(props: Props & { post: PublishedPost }) {
  const [brief, setBrief] = useState(
      "Create a fresh version for the current season. Check every price and offer against the current Brain.",
    ),
    [channel, setChannel] = useState(props.post.channel),
    [compact, setCompact] = useState(true),
    [quote, setQuote] = useState<Quote | null>(null),
    [artifact, setArtifact] = useState<ReuseArtifact | null>(null),
    [requestKey, setRequestKey] = useState(() => crypto.randomUUID()),
    [metrics, setMetrics] = useState({
      impressions: "",
      engagements: "",
      clicks: "",
      source: "",
    });
  const input = {
    draftId: props.post.draftId,
    brief,
    channel,
    compact,
    requestKey,
  };
  const estimate = useMutation({
      mutationFn: () => props.api.reuseQuote(input),
      onSuccess: setQuote,
      onError: (error) => toast.error(errorText(error)),
    }),
    generate = useMutation({
      mutationFn: () =>
        props.api.reuseGenerate({ ...input, quoteHash: quote?.quoteHash }),
      onSuccess: setArtifact,
      onError: (error) => toast.error(errorText(error)),
    }),
    apply = useWork(
      props,
      async () => {
        if (!artifact) throw new Error("Generate a suggestion first.");
        const result = await props.api.reuseApply(artifact.id);
        toast.info(`Draft created. Open Content Studio to review it.`);
        setArtifact((previous) => (previous ? { ...previous, result } : null));
      },
      "Draft saved",
    ),
    performance = useWork(props, (event: FormEvent) => {
      event.preventDefault();
      return props.api.performance({
        postId: props.post.id,
        impressions: Number(metrics.impressions),
        engagements: Number(metrics.engagements),
        clicks: Number(metrics.clicks),
        source: metrics.source,
        capturedAt: new Date().toISOString(),
      });
    });
  return (
    <div className="space-y-4">
      <Card className="p-5">
        <h3 className="mb-4 text-sm font-semibold">Fresh content suggestion</h3>
        <div className="space-y-4">
          <Field label="Brief">
            <textarea
              className={x.textarea}
              rows={4}
              maxLength={1000}
              value={brief}
              onChange={(e) => {
                setBrief(e.target.value);
                setQuote(null);
                setArtifact(null);
                setRequestKey(crypto.randomUUID());
              }}
            />
          </Field>
          <Field label="Target channel">
            <select
              className={x.input}
              value={channel}
              onChange={(e) => {
                setChannel(e.target.value);
                setQuote(null);
                setArtifact(null);
                setRequestKey(crypto.randomUUID());
              }}
            >
              {[
                "FACEBOOK_PAGE",
                "INSTAGRAM_ACCOUNT",
                "LINKEDIN_ORGANIZATION",
                "GOOGLE_BUSINESS_LOCATION",
              ].map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </Field>
          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={compact}
              onChange={(e) => {
                setCompact(e.target.checked);
                setQuote(null);
                setArtifact(null);
                setRequestKey(crypto.randomUUID());
              }}
            />
            Compact generation
          </label>
          <Button
            size="sm"
            disabled={
              !props.can("content:write") || estimate.isPending || !brief.trim()
            }
            onClick={() => estimate.mutate()}
          >
            Preview AI credits
          </Button>
          <ErrorBox error={estimate.error || generate.error || apply.error} />
          {quote && (
            <div className="rounded-lg border border-blue-100 bg-blue-50 p-4 text-xs">
              <p>
                Estimated {quote.estimatedCredits.toLocaleString("en-IN")}{" "}
                credits · available{" "}
                {quote.availableCredits.toLocaleString("en-IN")}
              </p>
              <Button
                className="mt-3"
                size="sm"
                disabled={
                  !quote.canGenerate ||
                  generate.isPending ||
                  Boolean(artifact) ||
                  !props.can("content:write")
                }
                onClick={() => generate.mutate()}
              >
                Generate fresh suggestion
              </Button>
            </div>
          )}
          {artifact && (
            <div className="space-y-3 rounded-xl border p-4">
              <p className="whitespace-pre-wrap text-sm leading-6">
                {artifact.payload.content}
              </p>
              {artifact.payload.reviewNotes?.map((note, i) => (
                <p key={i} className="text-xs text-amber-700">
                  {note}
                </p>
              ))}
              <p className="text-xs text-slate-500">
                Check factual claims and duplicate wording before publishing.
                This creates an unapproved draft.
              </p>
              <Button
                disabled={apply.isPending || Boolean(artifact.result?.draftId)}
                onClick={() => apply.mutate()}
              >
                Save as draft
              </Button>
              {artifact.result?.draftId && (
                <a
                  href="/admin/content"
                  className="ml-3 text-xs text-blue-600 underline"
                >
                  Open Content Studio
                </a>
              )}
            </div>
          )}
        </div>
      </Card>
      <Card className="p-5">
        <h3 className="mb-4 text-sm font-semibold">
          Record performance from a channel report
        </h3>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            performance.mutate(event);
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-3 gap-3">
            {(["impressions", "engagements", "clicks"] as const).map((key) => (
              <Field key={key} label={key}>
                <input
                  className={x.input}
                  type="number"
                  min="0"
                  max="2147483647"
                  required
                  value={metrics[key]}
                  onChange={(e) =>
                    setMetrics({ ...metrics, [key]: e.target.value })
                  }
                />
              </Field>
            ))}
          </div>
          <Field label="Report/source reference">
            <input
              className={x.input}
              required
              maxLength={200}
              placeholder="Instagram Insights — report date"
              value={metrics.source}
              onChange={(e) =>
                setMetrics({ ...metrics, source: e.target.value })
              }
            />
          </Field>
          <ErrorBox error={performance.error} />
          <Button
            type="submit"
            disabled={!props.can("content:write") || performance.isPending}
          >
            Record performance
          </Button>
        </form>
      </Card>
    </div>
  );
}
