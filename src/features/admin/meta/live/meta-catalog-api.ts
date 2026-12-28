import { apiClient } from "@/lib/api/client";
import { companyScopeHeaders } from "@/lib/api/company-scope";

export interface CatalogLink { catalogId: string; catalogName: string; businessId: string | null; linkedAt: string }
export interface CatalogState { missing: string[]; link: CatalogLink | null }
export interface CatalogOption { id: string; name: string; productCount: number | null; vertical: string | null; businessId: string; businessName: string }
export interface CatalogProduct {
  id: string; retailerId: string; name: string; description: string | null; price: string | null; currency: string | null;
  availability: string | null; condition: string | null; imageUrl: string | null; url: string | null; brand: string | null;
}
export interface ProductInput {
  mode: "create" | "update"; retailerId: string; name: string; description: string; price: string; currency: string;
  availability: string; condition: string; imageUrl: string; url: string; brand: string;
}
export interface ImportResult { sent: number; handles: string[]; problems: Array<{ row: number; errors: string[] }> }
export interface BatchStatus { status: string; errors: string[]; warnings: string[] }

export const AVAILABILITY = ["in stock", "out of stock", "preorder", "available for order", "discontinued"] as const;
export const CONDITION = ["new", "refurbished", "used"] as const;

/** Product catalog of one client: every call names the client explicitly (the backend requires it). */
export function catalogApi(companyId: string, clientId: string) {
  const base = "/integrations/meta-catalog";
  const headers = () => companyScopeHeaders(companyId, { "x-client-id": clientId });
  const get = <T,>(path: string, query?: Record<string, string | undefined>, signal?: AbortSignal) => apiClient.request<T>({ method: "GET", path: `${base}${path}`, headers: headers(), query, signal });
  const send = <T,>(method: "POST" | "PUT" | "DELETE", path: string, body?: unknown) => apiClient.request<T>({ method, path: `${base}${path}`, headers: headers(), ...(body === undefined ? {} : { body }) });
  return {
    state: (signal?: AbortSignal) => get<CatalogState>("", undefined, signal),
    catalogs: (signal?: AbortSignal) => get<{ catalogs: CatalogOption[] }>("/catalogs", undefined, signal),
    link: (catalogId: string) => send<CatalogLink>("PUT", "/link", { catalogId }),
    unlink: () => send<{ unlinked: boolean }>("DELETE", "/link"),
    products: (after?: string, signal?: AbortSignal) => get<{ products: CatalogProduct[]; nextCursor: string | null }>("/products", { after }, signal),
    save: (input: ProductInput) => send<{ id: string | null; retailerId: string; handles: string[] }>("POST", "/products", input),
    remove: (retailerId: string) => send<{ retailerId: string; handles: string[] }>("DELETE", `/products/${encodeURIComponent(retailerId)}`),
    importCsv: (csv: string) => send<ImportResult>("POST", "/import", { csv }),
    batch: (handle: string) => get<BatchStatus>("/batches/status", { handle }),
  };
}
