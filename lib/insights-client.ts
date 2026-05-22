export type PmInsight = {
  id: string;
  headline: string;
  detail: string;
  severity: string;
  pct: number;
  clusterId: string;
  recommendedAction?: string;
  sampleQuote?: string;
  turnCount?: number;
  negativePct?: number;
};

export type InsightCluster = {
  id: string;
  label: string;
  count: number;
  pct: number;
  avgSentiment: number;
  negativePct: number;
  sampleInputs: string[];
};

export type InsightDrift = {
  clusterId: string;
  label: string;
  headline: string;
  detail: string;
  driftScore: number;
  severity: string;
  currentTopTerms: string[];
};

export type InsightsPayload = {
  success?: boolean;
  insights: PmInsight[];
  clusters: InsightCluster[];
  drift: InsightDrift[];
  sentimentBreakdown: Record<string, number>;
  totalTurns: number;
  totalConversations: number;
  dataSource?: string;
  embeddings?: {
    enabled: boolean;
    model: string | null;
    embeddedTurns: number;
    totalTurns: number;
    vectorStore?: { provider: string; cloudCount: number; error?: string } | null;
  };
};

const CACHE_TTL_MS = 3_000;

let cache: InsightsPayload | null = null;
let cachedAt = 0;
let inflight: Promise<InsightsPayload> | null = null;

async function requestInsights(): Promise<InsightsPayload> {
  const res = await fetch("/api/analytics/insights");
  const data = (await res.json()) as InsightsPayload;
  cache = data;
  cachedAt = Date.now();
  return data;
}

export function getCachedInsights(): InsightsPayload | null {
  return cache;
}

export function isInsightsCacheFresh(): boolean {
  return cache !== null && Date.now() - cachedAt < CACHE_TTL_MS;
}

/** Fetch insights; reuses in-flight request and optional cache. */
export async function fetchInsights(opts?: { force?: boolean }): Promise<InsightsPayload> {
  if (!opts?.force && isInsightsCacheFresh() && cache) {
    return cache;
  }

  if (inflight) {
    return inflight;
  }

  inflight = requestInsights().finally(() => {
    inflight = null;
  });

  return inflight;
}

/** Warm cache before navigation (hover/focus/click). */
export function prefetchInsights(force = true): Promise<InsightsPayload> {
  return fetchInsights({ force });
}

export function invalidateInsightsCache(): void {
  cachedAt = 0;
}
