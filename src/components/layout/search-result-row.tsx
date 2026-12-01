"use client";
import { ChevronRight, Star, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
export function SearchHighlight({
  text,
  term,
}: {
  text: string;
  term: string;
}) {
  const words = [
    ...new Set(term.toLowerCase().split(/\s+/).filter(Boolean)),
  ].sort((a, b) => b.length - a.length);
  if (!words.length) return <>{text}</>;
  const regex = words
    .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|");
  return (
    <>
      {text.split(new RegExp(`(${regex})`, "ig")).map((part, index) =>
        words.includes(part.toLowerCase()) ? (
          <mark
            key={index}
            className="rounded-sm bg-amber-100 px-0.5 text-amber-900"
          >
            {part}
          </mark>
        ) : (
          <span key={index}>{part}</span>
        ),
      )}
    </>
  );
}
export function SearchResultRow({
  item,
  icon: Icon,
  active,
  pinned,
  term,
  onHover,
  onSelect,
  onTogglePin,
  rowId,
}: {
  item: {
    title: string;
    subtitle: string;
    badge?: string;
    tone?: "brand" | "success" | "warning" | "danger" | "info" | "neutral";
  };
  icon: LucideIcon;
  active: boolean;
  pinned: boolean;
  term: string;
  onHover: () => void;
  onSelect: () => void;
  onTogglePin: () => void;
  rowId?: string;
}) {
  return (
    <div className="group relative">
      <button
        type="button"
        role="option"
        id={rowId}
        aria-selected={active}
        onMouseEnter={onHover}
        onFocus={onHover}
        onClick={onSelect}
        className={`flex w-full items-center gap-3 rounded-md px-3 py-2.5 pr-12 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${active ? "bg-blue-50" : "hover:bg-slate-50"}`}
      >
        <span
          className={`grid size-8 shrink-0 place-items-center rounded-md border bg-white ${active ? "border-blue-200 text-blue-600" : "border-slate-200 text-slate-500"}`}
        >
          <Icon className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-semibold text-slate-800">
            <SearchHighlight text={item.title} term={term} />
          </span>
          <span className="mt-0.5 block truncate text-xs text-slate-500">
            <SearchHighlight text={item.subtitle} term={term} />
          </span>
        </span>
        {item.badge && (
          <Badge
            tone={item.tone ?? "neutral"}
            className="hidden max-w-32 truncate sm:inline-flex"
          >
            {item.badge.replaceAll("_", " ")}
          </Badge>
        )}
        <ChevronRight
          className={`hidden size-3.5 text-slate-400 sm:block ${active ? "opacity-100" : "opacity-0"}`}
        />
      </button>
      <button
        type="button"
        onClick={onTogglePin}
        aria-label={`${pinned ? "Unpin" : "Pin"} ${item.title}`}
        title={pinned ? "Unpin result" : "Pin result"}
        className={`absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${pinned ? "text-amber-500" : "text-slate-400"}`}
      >
        <Star className={`size-3.5 ${pinned ? "fill-current" : ""}`} />
      </button>
    </div>
  );
}
