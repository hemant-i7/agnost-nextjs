import type { EventRecord } from "./event-store";

const STOP = new Set(["the", "a", "an", "is", "are", "was", "i", "my", "to", "and", "it", "for", "on", "in", "with", "that", "this", "be", "have", "not", "you", "your"]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 2 && !STOP.has(t));
}

export function termVector(tokens: string[]): Map<string, number> {
  const v = new Map<string, number>();
  for (const t of tokens) v.set(t, (v.get(t) ?? 0) + 1);
  return v;
}

export function mergeVectors(vectors: Map<string, number>[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const v of vectors) {
    for (const [k, n] of v) out.set(k, (out.get(k) ?? 0) + n);
  }
  return out;
}

export function cosineSimilarity(a: Map<string, number>, b: Map<string, number>): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (const n of a.values()) na += n * n;
  for (const n of b.values()) nb += n * n;
  for (const [k, va] of a) {
    const vb = b.get(k);
    if (vb) dot += va * vb;
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

export function centroidFromTexts(texts: string[]): Map<string, number> {
  if (texts.length === 0) return new Map();
  const vecs = texts.map((t) => termVector(tokenize(t)));
  const merged = mergeVectors(vecs);
  for (const [k, v] of merged) merged.set(k, v / texts.length);
  return merged;
}

export function topTerms(v: Map<string, number>, n = 5): string[] {
  return [...v.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => k);
}

export function clusterInputs(events: EventRecord[], clusterId: string): string[] {
  return events.filter((e) => e.topicCluster === clusterId).map((e) => e.input);
}
