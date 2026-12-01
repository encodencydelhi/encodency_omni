export interface ReportingMetadata {
  context?: {
    clientLabel: string;
    from: string;
    to: string;
    rangeDays: number;
    generatedAt: string;
  };
  coverage?: {
    sources: Record<string, string>;
    notes: string[];
    limitedSources: string[];
  };
}
