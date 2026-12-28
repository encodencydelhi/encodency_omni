"use client";

import { useState, type ReactNode } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, FileUp, Loader2, Package, Pencil, Plus, RefreshCw, Trash2, Unlink } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils/cn";
import { useTenancyContext } from "@/lib/api/tenancy-context";
import { ApiError } from "@/types/api";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { MetaScopeBar } from "@/features/admin/meta-ads/components/scope-bar";
import { btn, btnPrimary, EmptyState, TableShell, Td, Th, Tr } from "@/features/admin/meta-ads/components/ui";
import { useMeta } from "../connection-context";
import { AVAILABILITY, CONDITION, catalogApi, type BatchStatus, type CatalogProduct, type ImportResult, type ProductInput } from "../live/meta-catalog-api";
import { ConnectionGate, InlineNotice, MetaShell, Pill, Section, Thumb } from "../ui";

const errorText = (cause: unknown, fallback: string) => (ApiError.isApiError(cause) ? cause.message : cause instanceof Error ? cause.message : fallback);
const input = "h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20";
const danger = "inline-flex items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-[11.5px] font-semibold text-white hover:bg-rose-700 disabled:opacity-50";
const KEY = "meta-catalog";

export function MetaCatalogPage() {
  return (
    <MetaShell title="Product catalog" subtitle="Products you sell on Facebook and Instagram, managed in your Meta catalog." showRefresh={false}>
      <MetaScopeBar />
      <ConnectionGate>
        <CatalogBody />
      </ConnectionGate>
    </MetaShell>
  );
}

function CatalogBody() {
  const meta = useMeta();
  const { companyId, clientId } = useTenancyContext();
  const api = catalogApi(companyId, clientId);
  const state = useQuery({ queryKey: [KEY, companyId, clientId, "state"], enabled: Boolean(companyId && clientId), queryFn: ({ signal }) => api.state(signal) });

  if (state.isPending) return <div className="h-48 animate-pulse rounded-lg border border-slate-200 bg-white" role="status" aria-label="Loading catalog" />;
  if (state.isError) {
    return <InlineNotice tone="red" title="The catalog could not be loaded" action={<button type="button" className={btn} onClick={() => void state.refetch()}>Try again</button>}>{errorText(state.error, "Try again in a moment.")}</InlineNotice>;
  }
  const { missing, link } = state.data;
  if (missing.length) {
    return (
      <InlineNotice
        tone="amber"
        title="Catalog permission not given yet"
        action={<button type="button" className={btnPrimary} onClick={() => void meta.connect()} disabled={meta.busy === "connect"}>{meta.busy === "connect" && <Loader2 className="size-4 animate-spin" />}Reconnect Meta</button>}
      >
        To manage products, the Meta login must allow <b>{missing.join(" and ")}</b>. Click Reconnect and keep these permissions ticked on Meta&apos;s screen. Until Meta approves the app for catalog_management, only people with a role on the Meta app can use this.
      </InlineNotice>
    );
  }
  return link ? <LinkedCatalog api={api} link={link} /> : <CatalogPicker api={api} />;
}

type Api = ReturnType<typeof catalogApi>;

function CatalogPicker({ api, onCancel }: { api: Api; onCancel?: () => void }) {
  const qc = useQueryClient();
  const { companyId, clientId } = useTenancyContext();
  const [selected, setSelected] = useState("");
  const list = useQuery({ queryKey: [KEY, companyId, clientId, "catalogs"], queryFn: ({ signal }) => api.catalogs(signal) });
  const link = useMutation({
    mutationFn: (catalogId: string) => api.link(catalogId),
    onSuccess: (saved) => { toast.success(`Linked ${saved.catalogName}`); void qc.invalidateQueries({ queryKey: [KEY, companyId, clientId] }); onCancel?.(); },
    onError: (cause) => toast.error("Could not link the catalog", { description: errorText(cause, "Try again.") }),
  });
  const catalogs = list.data?.catalogs ?? [];
  return (
    <Section
      title="Choose a product catalog"
      description="Catalogs in the business portfolios your Meta login belongs to. The chosen catalog is used only for the selected client."
      action={<>
        {onCancel && <button type="button" className={btn} onClick={onCancel}>Cancel</button>}
        <button type="button" className={btn} onClick={() => void list.refetch()}><RefreshCw className={cn("size-3.5", list.isFetching && "animate-spin")} />Refresh</button>
      </>}
    >
      {list.isPending && <p className="text-xs text-slate-500"><Loader2 className="mr-1 inline size-3.5 animate-spin" />Loading catalogs from Meta…</p>}
      {list.isError && <InlineNotice tone="red" title="Catalogs could not be loaded">{errorText(list.error, "Try again.")}</InlineNotice>}
      {list.isSuccess && !catalogs.length && (
        <EmptyState icon={Package} title="No catalog found" description="Your Meta login has no product catalog yet. Create one in Meta Commerce Manager (commerce.facebook.com), then click Refresh." compact />
      )}
      {catalogs.length > 0 && (
        <div className="space-y-2">
          {catalogs.map((catalog) => (
            <label key={catalog.id} className={cn("flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-xs", selected === catalog.id ? "border-blue-400 bg-blue-50" : "border-slate-200 hover:bg-slate-50")}>
              <input type="radio" name="catalog" value={catalog.id} checked={selected === catalog.id} onChange={() => setSelected(catalog.id)} />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-slate-900">{catalog.name}</span>
                <span className="block text-[11px] text-slate-500">{catalog.businessName || "Business portfolio"} · ID {catalog.id}{catalog.vertical ? ` · ${catalog.vertical}` : ""}</span>
              </span>
              {catalog.productCount !== null && <Pill>{catalog.productCount} products</Pill>}
            </label>
          ))}
          <div className="flex justify-end pt-2">
            <button type="button" className={btnPrimary} disabled={!selected || link.isPending} onClick={() => link.mutate(selected)}>
              {link.isPending && <Loader2 className="size-4 animate-spin" />}Link catalog
            </button>
          </div>
        </div>
      )}
    </Section>
  );
}

function LinkedCatalog({ api, link }: { api: Api; link: { catalogId: string; catalogName: string } }) {
  const qc = useQueryClient();
  const { companyId, clientId } = useTenancyContext();
  const [changing, setChanging] = useState(false);
  const [editing, setEditing] = useState<CatalogProduct | "new" | null>(null);
  const [deleting, setDeleting] = useState<CatalogProduct | null>(null);
  const [importing, setImporting] = useState(false);
  const [unlinking, setUnlinking] = useState(false);
  const [handles, setHandles] = useState<Array<{ handle: string; label: string }>>([]);
  const productsKey = [KEY, companyId, clientId, "products", link.catalogId];
  const products = useInfiniteQuery({
    queryKey: productsKey,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) => api.products(pageParam, signal),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
  const unlink = useMutation({
    mutationFn: () => api.unlink(),
    onSuccess: () => { toast.success("Catalog unlinked from this client"); setUnlinking(false); void qc.invalidateQueries({ queryKey: [KEY, companyId, clientId] }); },
    onError: (cause) => toast.error("Could not unlink", { description: errorText(cause, "Try again.") }),
  });
  const track = (list: string[], label: string) => setHandles((current) => [...list.map((handle) => ({ handle, label })), ...current].slice(0, 10));
  const rows = products.data?.pages.flatMap((page) => page.products) ?? [];

  if (changing) return <CatalogPicker api={api} onCancel={() => setChanging(false)} />;
  return (
    <div className="space-y-2.5">
      <Section
        title={<span className="flex items-center gap-2"><Package className="size-4 text-blue-600" />{link.catalogName}</span>}
        description={`Catalog ID ${link.catalogId}. Products here can be tagged in Facebook and Instagram posts and shown in your shop.`}
        action={<>
          <button type="button" className={btn} onClick={() => setChanging(true)}>Change catalog</button>
          <button type="button" className={btn} onClick={() => setUnlinking(true)}><Unlink className="size-3.5" />Unlink</button>
        </>}
      >
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={btnPrimary} onClick={() => setEditing("new")}><Plus className="size-4" />Add product</button>
          <button type="button" className={btn} onClick={() => setImporting(true)}><FileUp className="size-3.5" />Import CSV</button>
          <button type="button" className={btn} onClick={() => void products.refetch()}><RefreshCw className={cn("size-3.5", products.isFetching && "animate-spin")} />Refresh list</button>
        </div>
        {handles.length > 0 && <BatchList api={api} handles={handles} />}
      </Section>

      <Section title="Products" description="Read live from Meta. Edits, deletes and imports are applied by Meta in the background, usually within a few minutes." flush>
        {products.isPending && <p className="p-4 text-xs text-slate-500"><Loader2 className="mr-1 inline size-3.5 animate-spin" />Loading products…</p>}
        {products.isError && <div className="p-4"><InlineNotice tone="red" title="Products could not be loaded">{errorText(products.error, "Try again.")}</InlineNotice></div>}
        {products.isSuccess && !rows.length && <EmptyState icon={Package} title="No products yet" description="Add your first product, or import many at once from a CSV file." compact />}
        {rows.length > 0 && (
          <TableShell minWidth={860}>
            <thead><tr><Th>Product</Th><Th>SKU / ID</Th><Th>Price</Th><Th>Availability</Th><Th>Condition</Th><Th className="text-right">Actions</Th></tr></thead>
            <tbody>
              {rows.map((product) => (
                <Tr key={product.id}>
                  <Td>
                    <div className="flex items-center gap-2.5">
                      <Thumb src={product.imageUrl} alt={product.name} className="size-10 shrink-0 rounded-md" />
                      <div className="min-w-0">
                        <p className="max-w-[260px] truncate font-semibold text-slate-900">{product.name}</p>
                        {product.brand && <p className="text-[11px] text-slate-500">{product.brand}</p>}
                      </div>
                    </div>
                  </Td>
                  <Td><code className="text-[11px]">{product.retailerId}</code></Td>
                  <Td>{product.price ?? "—"}</Td>
                  <Td>{product.availability ? <Pill tone={product.availability === "in stock" ? "green" : "slate"}>{product.availability}</Pill> : "—"}</Td>
                  <Td>{product.condition ?? "—"}</Td>
                  <Td className="text-right">
                    <div className="flex justify-end gap-1.5">
                      {product.url && <a className={btn} href={product.url} target="_blank" rel="noreferrer" aria-label={`Open ${product.name}`}><ExternalLink className="size-3.5" /></a>}
                      <button type="button" className={btn} onClick={() => setEditing(product)} aria-label={`Edit ${product.name}`}><Pencil className="size-3.5" /></button>
                      <button type="button" className={btn} onClick={() => setDeleting(product)} aria-label={`Delete ${product.name}`}><Trash2 className="size-3.5 text-rose-600" /></button>
                    </div>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </TableShell>
        )}
        {products.hasNextPage && (
          <div className="flex justify-center border-t border-slate-200 p-3">
            <button type="button" className={btn} disabled={products.isFetchingNextPage} onClick={() => void products.fetchNextPage()}>
              {products.isFetchingNextPage && <Loader2 className="size-3.5 animate-spin" />}Load more
            </button>
          </div>
        )}
      </Section>

      {editing && <ProductDialog api={api} product={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSaved={(list, label) => { if (list.length) track(list, label); void qc.invalidateQueries({ queryKey: productsKey }); }} />}
      {importing && <ImportDialog api={api} onClose={() => setImporting(false)} onSent={(list, count) => track(list, `Import of ${count} products`)} />}
      {deleting && <DeleteDialog api={api} product={deleting} onClose={() => setDeleting(null)} onDeleted={(list) => track(list, `Delete ${deleting.retailerId}`)} />}
      <Dialog open={unlinking} onOpenChange={setUnlinking}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Unlink this catalog?</DialogTitle>
            <DialogDescription>{link.catalogName} stays in Meta with all its products. Only the link to this client is removed.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <button type="button" className={btn} onClick={() => setUnlinking(false)}>Cancel</button>
            <button type="button" className={danger} disabled={unlink.isPending} onClick={() => unlink.mutate()}>{unlink.isPending && <Loader2 className="size-4 animate-spin" />}Unlink</button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function BatchList({ api, handles }: { api: Api; handles: Array<{ handle: string; label: string }> }) {
  return (
    <div className="mt-3 space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3">
      <p className="text-[11px] font-semibold text-slate-700">Changes sent to Meta (applied in the background)</p>
      {handles.map((item) => <BatchRow key={item.handle} api={api} {...item} />)}
    </div>
  );
}

function BatchRow({ api, handle, label }: { api: Api; handle: string; label: string }) {
  const [status, setStatus] = useState<BatchStatus | null>(null);
  const check = useMutation({ mutationFn: () => api.batch(handle), onSuccess: setStatus, onError: (cause) => toast.error("Status check failed", { description: errorText(cause, "Try again.") }) });
  const tone = status?.status === "finished" ? (status.errors.length ? "amber" : "green") : "slate";
  return (
    <div className="text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium text-slate-800">{label}</span>
        {status && <Pill tone={tone}>{status.status}</Pill>}
        <button type="button" className={cn(btn, "py-1")} disabled={check.isPending} onClick={() => check.mutate()}>{check.isPending && <Loader2 className="size-3 animate-spin" />}Check status</button>
      </div>
      {status && [...status.errors.map((e) => ["Error", e]), ...status.warnings.map((w) => ["Warning", w])].map(([kind, text], index) => (
        <p key={index} className={cn("mt-1 text-[11px]", kind === "Error" ? "text-rose-700" : "text-amber-700")}>{kind}: {text}</p>
      ))}
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block text-xs">
      <span className="mb-1 block font-semibold text-slate-700">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-slate-500">{hint}</span>}
    </label>
  );
}

/** Meta returns price as display text such as "₹499.00" or "INR499.00"; keep only the amount for editing. */
const priceAmount = (value: string | null) => (value ? (/[\d,]+(?:\.\d{1,2})?/.exec(value)?.[0] ?? "").replace(/,/g, "") : "");

function ProductDialog({ api, product, onClose, onSaved }: { api: Api; product: CatalogProduct | null; onClose: () => void; onSaved: (handles: string[], label: string) => void }) {
  const [form, setForm] = useState<ProductInput>({
    mode: product ? "update" : "create",
    retailerId: product?.retailerId ?? "", name: product?.name ?? "", description: product?.description ?? "",
    price: priceAmount(product?.price ?? null), currency: product?.currency ?? "INR",
    availability: product?.availability ?? "in stock", condition: product?.condition ?? "new",
    imageUrl: product?.imageUrl ?? "", url: product?.url ?? "", brand: product?.brand ?? "",
  });
  const [errors, setErrors] = useState<string[]>([]);
  const set = (key: keyof ProductInput) => (event: { target: { value: string } }) => setForm((current) => ({ ...current, [key]: event.target.value }));
  const save = useMutation({
    mutationFn: () => api.save(form),
    onSuccess: (result) => {
      toast.success(product ? "Update sent to Meta" : "Product added", { description: product ? "Meta applies it within a few minutes. Use Check status to follow it." : undefined });
      onSaved(result.handles, `Edit ${result.retailerId}`);
      onClose();
    },
    onError: (cause) => {
      const list = ApiError.isApiError(cause) && Array.isArray(cause.details?.errors) ? (cause.details.errors as unknown[]).filter((e): e is string => typeof e === "string") : [];
      setErrors(list.length ? list : [errorText(cause, "Could not save the product.")]);
    },
  });
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{product ? `Edit ${product.name}` : "Add product"}</DialogTitle>
          <DialogDescription>Everything here is sent to your Meta catalog. Links must be public https:// pages that anyone can open.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="SKU / ID" hint={product ? "The SKU cannot be changed." : "Your own unique code, e.g. TEE-RED-M."}><input className={input} value={form.retailerId} onChange={set("retailerId")} disabled={Boolean(product)} maxLength={100} /></Field>
          <Field label="Name"><input className={input} value={form.name} onChange={set("name")} maxLength={150} /></Field>
          <div className="sm:col-span-2"><Field label="Description"><textarea className={cn(input, "h-24 py-2")} value={form.description} onChange={set("description")} maxLength={5000} /></Field></div>
          <Field label="Price" hint="Amount only, e.g. 499 or 499.50."><input className={input} value={form.price} onChange={set("price")} inputMode="decimal" /></Field>
          <Field label="Currency" hint="3-letter code."><input className={input} value={form.currency} onChange={set("currency")} maxLength={3} /></Field>
          <Field label="Availability"><select className={input} value={form.availability} onChange={set("availability")}>{AVAILABILITY.map((value) => <option key={value} value={value}>{value}</option>)}</select></Field>
          <Field label="Condition"><select className={input} value={form.condition} onChange={set("condition")}>{CONDITION.map((value) => <option key={value} value={value}>{value}</option>)}</select></Field>
          <div className="sm:col-span-2"><Field label="Image link" hint="Public https:// link to a product photo (at least 500 x 500 px is best)."><input className={input} value={form.imageUrl} onChange={set("imageUrl")} placeholder="https://" /></Field></div>
          <div className="sm:col-span-2"><Field label="Product page link" hint="Where a buyer can see or buy this product."><input className={input} value={form.url} onChange={set("url")} placeholder="https://" /></Field></div>
          <Field label="Brand (optional)"><input className={input} value={form.brand} onChange={set("brand")} maxLength={100} /></Field>
        </div>
        {errors.length > 0 && <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">{errors.map((error) => <p key={error}>{error}</p>)}</div>}
        <DialogFooter>
          <button type="button" className={btn} onClick={onClose}>Cancel</button>
          <button type="button" className={btnPrimary} disabled={save.isPending} onClick={() => { setErrors([]); save.mutate(); }}>{save.isPending && <Loader2 className="size-4 animate-spin" />}{product ? "Save changes" : "Add product"}</button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const SAMPLE = "id,title,description,price,currency,availability,condition,image_link,link,brand\nTEE-01,Cotton tee,Soft cotton t-shirt,499,INR,in stock,new,https://example.com/tee.jpg,https://example.com/tee,Acme";

function ImportDialog({ api, onClose, onSent }: { api: Api; onClose: () => void; onSent: (handles: string[], count: number) => void }) {
  const [file, setFile] = useState<{ name: string; text: string } | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const send = useMutation({
    mutationFn: () => api.importCsv(file!.text),
    onSuccess: (res) => { setResult(res); if (res.sent) { onSent(res.handles, res.sent); toast.success(`${res.sent} products sent to Meta`); } },
    onError: (cause) => toast.error("Import failed", { description: errorText(cause, "Try again.") }),
  });
  const pick = async (chosen: File | undefined) => {
    setResult(null);
    if (!chosen) return setFile(null);
    if (chosen.size > 2_000_000) { toast.error("File too large", { description: "Use a CSV under 2 MB (up to 500 products)." }); return; }
    setFile({ name: chosen.name, text: await chosen.text() });
  };
  const sample = () => {
    const url = URL.createObjectURL(new Blob([SAMPLE], { type: "text/csv" }));
    const a = document.createElement("a"); a.href = url; a.download = "catalog-sample.csv"; a.click(); URL.revokeObjectURL(url);
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Import products from CSV</DialogTitle>
          <DialogDescription>Up to 500 products per file. Required columns: id, title, description, price, image_link, link. Optional: currency (INR if empty), availability, condition, brand. A row whose id already exists updates that product.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3 text-xs">
          <button type="button" className={btn} onClick={sample}>Download sample CSV</button>
          <input type="file" accept=".csv,text/csv" onChange={(event) => void pick(event.target.files?.[0])} className="block w-full text-xs file:mr-3 file:rounded-lg file:border file:border-slate-300 file:bg-white file:px-3 file:py-1.5 file:text-xs file:font-semibold" />
          {file && <p className="text-slate-600">Selected: <b>{file.name}</b></p>}
          {result && (
            <div className="space-y-2">
              <p className={result.sent ? "text-emerald-700" : "text-slate-700"}>{result.sent ? `${result.sent} valid products were sent to Meta. Track them with Check status on the catalog card.` : "Nothing was sent: fix the rows below and import again."}</p>
              {result.problems.length > 0 && (
                <div className="max-h-56 overflow-y-auto rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">
                  <p className="mb-1 font-semibold">{result.problems.length} row(s) skipped</p>
                  {result.problems.map((problem) => <p key={problem.row}>Row {problem.row}: {problem.errors.join(" ")}</p>)}
                </div>
              )}
            </div>
          )}
        </div>
        <DialogFooter>
          <button type="button" className={btn} onClick={onClose}>{result ? "Close" : "Cancel"}</button>
          <button type="button" className={btnPrimary} disabled={!file || send.isPending} onClick={() => send.mutate()}>{send.isPending && <Loader2 className="size-4 animate-spin" />}Import</button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DeleteDialog({ api, product, onClose, onDeleted }: { api: Api; product: CatalogProduct; onClose: () => void; onDeleted: (handles: string[]) => void }) {
  const remove = useMutation({
    mutationFn: () => api.remove(product.retailerId),
    onSuccess: (result) => { toast.success("Delete sent to Meta", { description: "The product disappears within a few minutes." }); onDeleted(result.handles); onClose(); },
    onError: (cause) => toast.error("Could not delete", { description: errorText(cause, "Try again.") }),
  });
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete {product.name}?</DialogTitle>
          <DialogDescription>SKU {product.retailerId} is removed from the Meta catalog, and from any shop or post tag that uses it. This cannot be undone here.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <button type="button" className={btn} onClick={onClose}>Cancel</button>
          <button type="button" className={danger} disabled={remove.isPending} onClick={() => remove.mutate()}>{remove.isPending && <Loader2 className="size-4 animate-spin" />}Delete</button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
