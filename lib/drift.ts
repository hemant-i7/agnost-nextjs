import type { EventRecord } from "./event-store";
import { averageEmbeddings, cosineSimilarityVec } from "./embeddings";
import { centroidFromTexts, cosineSimilarity, topTerms } from "./vectors";

export type DriftAlert = {
  clusterId: string;
  label: string;
  driftScore: number;
  similarity: number;
  previousCount: number;
  currentCount: number;
  previousTopTerms: string[];
  currentTopTerms: string[];
  headline: string;
  detail: string;
  severity: "info" | "warning" | "critical";
  method: "embedding" | "term";
};

const LABELS: Record<string, string> = {
  refund_churn: "Refunds & cancellation",
  billing: "Billing & pricing",
  feature_request: "Feature requests",
  product_quality: "Product quality",
  checkout_errors: "Checkout errors",
  password_reset: "Password resets",
  security: "Security & compliance",
  support_success: "Support resolution",
  onboarding: "Onboarding",
  general: "General",
};

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const DRIFT_WARN = 0.25;
const DRIFT_CRIT = 0.45;

function embeddingCentroid(events: EventRecord[]): number[] | null {
  const vecs = events.map((e) => e.embedding).filter((e): e is number[] => !!e?.length);
  if (vecs.length < 3) return null;
  return averageEmbeddings(vecs);
}

export function detectClusterDrift(events: EventRecord[], now = Date.now()): DriftAlert[] {
  const current = events.filter((e) => now - e.timestamp <= WEEK_MS);
  const previous = events.filter(
    (e) => now - e.timestamp > WEEK_MS && now - e.timestamp <= 2 * WEEK_MS
  );

  if (previous.length < 5 || current.length < 5) return [];

  const clusterIds = new Set([
    ...current.map((e) => e.topicCluster),
    ...previous.map((e) => e.topicCluster),
  ]);

  const alerts: DriftAlert[] = [];

  for (const clusterId of clusterIds) {
    if (clusterId === "general") continue;

    const prevEvents = previous.filter((e) => e.topicCluster === clusterId);
    const currEvents = current.filter((e) => e.topicCluster === clusterId);

    if (prevEvents.length < 3 || currEvents.length < 3) continue;

    const prevEmb = embeddingCentroid(prevEvents);
    const currEmb = embeddingCentroid(currEvents);

    let similarity: number;
    let method: DriftAlert["method"];
    let prevTerms: string[];
    let currTerms: string[];

    if (prevEmb && currEmb) {
      similarity = cosineSimilarityVec(prevEmb, currEmb);
      method = "embedding";
      prevTerms = topTerms(centroidFromTexts(prevEvents.map((e) => e.input)));
      currTerms = topTerms(centroidFromTexts(currEvents.map((e) => e.input)));
    } else {
      const prevCentroid = centroidFromTexts(prevEvents.map((e) => e.input));
      const currCentroid = centroidFromTexts(currEvents.map((e) => e.input));
      similarity = cosineSimilarity(prevCentroid, currCentroid);
      method = "term";
      prevTerms = topTerms(prevCentroid);
      currTerms = topTerms(currCentroid);
    }

    const driftScore = 1 - similarity;
    if (driftScore < DRIFT_WARN) continue;

    const label = LABELS[clusterId] ?? clusterId;
    const newTerms = currTerms.filter((t) => !prevTerms.includes(t));
    const methodLabel = method === "embedding" ? "embedding centroid" : "term-frequency";

    alerts.push({
      clusterId,
      label,
      driftScore: Math.round(driftScore * 1000) / 1000,
      similarity: Math.round(similarity * 1000) / 1000,
      previousCount: prevEvents.length,
      currentCount: currEvents.length,
      previousTopTerms: prevTerms,
      currentTopTerms: currTerms,
      headline: `The "${label}" cluster has drifted — new sub-topic forming`,
      detail:
        newTerms.length > 0
          ? `${methodLabel} drift ${(driftScore * 100).toFixed(0)}%. Emerging terms: ${newTerms.join(", ")}. Was: ${prevTerms.slice(0, 3).join(", ")}.`
          : `${methodLabel} drift ${(driftScore * 100).toFixed(0)}% vs prior week (${prevEvents.length} → ${currEvents.length} turns).`,
      severity: driftScore >= DRIFT_CRIT ? "critical" : "warning",
      method,
    });
  }

  return alerts.sort((a, b) => b.driftScore - a.driftScore);
}
