"use client";
import type { ReportingMetadata } from "@/types/domain/reporting";
export function ReportCoverage({ data }: { data: ReportingMetadata }) {
  const unavailable = Object.entries(data.coverage?.sources ?? {})
    .filter(([, status]) => status === "unavailable")
    .map(([source]) => source);
  return (
    <div className="space-y-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
      {data.context && (
        <p>
          <strong className="text-slate-800">{data.context.clientLabel}</strong>{" "}
          · {data.context.from.slice(0, 10)} to {data.context.to.slice(0, 10)}{" "}
          UTC · Updated{" "}
          {new Date(data.context.generatedAt).toLocaleTimeString("en-IN")}
        </p>
      )}
      {unavailable.length > 0 && (
        <p role="status" className="text-amber-800">
          Some sources could not load: {unavailable.join(", ")}. Refresh to
          retry.
        </p>
      )}
      {data.coverage && (
        <details>
          <summary className="cursor-pointer font-medium text-blue-700">
            Data sources and coverage
          </summary>
          <ul className="mt-2 list-disc space-y-1 pl-4 leading-5">
            {data.coverage.notes.map((note, index) => (
              <li key={index}>{note}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
