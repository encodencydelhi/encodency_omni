export function normalizeSearch(value: string) {
  return value.normalize("NFKC").replace(/\s+/gu, " ").trim();
}
export function oneSearchEdit(a: string, b: string) {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0,
    j = 0,
    edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (a[i] === b[j + 1] && a[i + 1] === b[j]) {
      i += 2;
      j += 2;
    } else if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else {
      i++;
      j++;
    }
  }
  return edits + a.length - i + b.length - j <= 1;
}
export function groupSearchResults<T extends { id: string; group: string }>(
  items: T[],
): T[] {
  const groups = new Map<string, T[]>(),
    seen = new Set<string>();
  for (const item of items) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    const group = groups.get(item.group) ?? [];
    group.push(item);
    groups.set(item.group, group);
  }
  return [...groups.values()].flat();
}
export function safeSearchHref(href: unknown, base: "/admin" | "/super-admin") {
  if (
    typeof href !== "string" ||
    !href.startsWith("/") ||
    href.startsWith("//") ||
    /[\u0000-\u0020\\]/u.test(href)
  )
    return false;
  try {
    const url = new URL(href, "https://workspace.invalid");
    return (
      url.origin === "https://workspace.invalid" &&
      (url.pathname === base || url.pathname.startsWith(base + "/"))
    );
  } catch {
    return false;
  }
}
export function validSearchBookmark(
  value: unknown,
  base: "/admin" | "/super-admin",
): boolean {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === "string" &&
    typeof item.kind === "string" &&
    typeof item.group === "string" &&
    typeof item.title === "string" &&
    typeof item.subtitle === "string" &&
    Array.isArray(item.preview) &&
    item.preview.every(
      (row) =>
        row &&
        typeof row === "object" &&
        typeof row.label === "string" &&
        typeof row.value === "string",
    ) &&
    (safeSearchHref(item.href, base) ||
      (base === "/admin" &&
        item.id === "cmd-ai-assistant" &&
        item.isAiAction === true &&
        item.href === "#assistant"))
  );
}
export function searchStorageKey(
  base: string,
  userId: string | undefined,
  companyId?: string,
) {
  return `${base}:v2:${userId ?? "anonymous"}${companyId ? ":" + companyId : ""}`;
}
export function scoreSearchPage(
  query: string,
  item: { title: string; subtitle: string; group: string },
  synonyms: Record<string, string[]> = {},
) {
  const q = normalizeSearch(query).toLowerCase(),
    title = item.title.toLowerCase(),
    haystack = `${title} ${item.subtitle} ${item.group}`.toLowerCase(),
    tokens = q.split(" ").filter(Boolean);
  if (!tokens.length) return 0;
  const matches = (token: string) =>
    haystack.includes(token) ||
    (synonyms[token] ?? []).some((word) => haystack.includes(word)) ||
    (token.length >= 5 &&
      title.split(/[\s&/_-]+/).some((word) => oneSearchEdit(token, word)));
  if (!tokens.every(matches)) return 0;
  if (title === q) return 600;
  if (title.startsWith(q)) return 460;
  if (title.split(/[\s&/_-]+/).some((word) => word.startsWith(q))) return 380;
  if (q.length >= 3 && haystack.includes(q)) return 260;
  return tokens.length > 1 ? 220 : q.length >= 3 ? 180 : 0;
}
