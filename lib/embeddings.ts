import { assignCluster } from "./analytics-engine";

export const EMBEDDING_MODEL = "text-embedding-3-small";
const SIM_THRESHOLD = 0.32;
const EMBED_BATCH = 64;

export const TOPIC_PROTOTYPES: { id: string; text: string }[] = [
  { id: "refund_churn", text: "User wants a refund, cancel subscription, or switch to a competitor" },
  { id: "password_reset", text: "User forgot password, cannot log in, or needs password reset email" },
  { id: "billing", text: "User confused about billing, invoice, pricing, or double charge" },
  { id: "feature_request", text: "User requests a new feature, integration, API, or product improvement" },
  { id: "checkout_errors", text: "User cannot complete checkout, payment failed, gateway timeout, card declined" },
  { id: "product_quality", text: "User reports bugs, slowness, broken features, or poor product quality" },
  { id: "security", text: "User asks about data security, GDPR, privacy, SOC2, or compliance" },
  { id: "support_success", text: "User thanks support, problem resolved, positive feedback" },
  { id: "onboarding", text: "User is new, asking how the product works or getting started" },
];

export function hasEmbeddingKey(): boolean {
  return !!process.env.OPENAI_API_KEY?.trim();
}

export function cosineSimilarityVec(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

export function averageEmbeddings(vectors: number[][]): number[] {
  if (vectors.length === 0) return [];
  const dim = vectors[0].length;
  const out = new Array(dim).fill(0);
  for (const v of vectors) {
    for (let i = 0; i < dim; i++) out[i] += v[i];
  }
  for (let i = 0; i < dim; i++) out[i] /= vectors.length;
  return out;
}

let prototypeEmbeddings: Map<string, number[]> | null = null;

export async function loadTopicPrototypeEmbeddings(): Promise<Map<string, number[]>> {
  if (prototypeEmbeddings) return prototypeEmbeddings;
  if (!hasEmbeddingKey()) return new Map();

  const texts = TOPIC_PROTOTYPES.map((p) => p.text);
  const vectors = await embedTexts(texts);
  prototypeEmbeddings = new Map();
  TOPIC_PROTOTYPES.forEach((p, i) => {
    const v = vectors[i];
    if (v) prototypeEmbeddings!.set(p.id, v);
  });
  return prototypeEmbeddings;
}

export function nearestTopicCluster(
  embedding: number[],
  prototypes: Map<string, number[]>
): { cluster: string; similarity: number } {
  let bestId = "general";
  let bestSim = -1;
  for (const [id, vec] of prototypes) {
    const sim = cosineSimilarityVec(embedding, vec);
    if (sim > bestSim) {
      bestSim = sim;
      bestId = id;
    }
  }
  if (bestSim < SIM_THRESHOLD) return { cluster: "general", similarity: bestSim };
  return { cluster: bestId, similarity: bestSim };
}

export async function embedText(text: string): Promise<number[] | null> {
  const batch = await embedTexts([text]);
  return batch[0] ?? null;
}

export async function embedTexts(texts: string[]): Promise<(number[] | null)[]> {
  if (!hasEmbeddingKey() || texts.length === 0) {
    return texts.map(() => null);
  }

  const key = process.env.OPENAI_API_KEY!.trim();
  const results: (number[] | null)[] = new Array(texts.length).fill(null);

  for (let i = 0; i < texts.length; i += EMBED_BATCH) {
    const chunk = texts.slice(i, i + EMBED_BATCH);
    try {
      const res = await fetch("https://api.openai.com/v1/embeddings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({ model: EMBEDDING_MODEL, input: chunk }),
      });

      if (!res.ok) {
        console.error("OpenAI embeddings error:", await res.text());
        continue;
      }

      const data = (await res.json()) as {
        data: { index: number; embedding: number[] }[];
      };
      for (const item of data.data) {
        results[i + item.index] = item.embedding;
      }
    } catch (err) {
      console.error("embedTexts failed:", err);
    }
  }

  return results;
}

export type ClusterAssignment = {
  cluster: string;
  method: "embedding" | "keyword";
  similarity?: number;
  embedding?: number[];
};

export async function resolveCluster(input: string, intent: string): Promise<ClusterAssignment> {
  const keywordCluster = assignCluster(input, intent);

  if (!hasEmbeddingKey()) {
    return { cluster: keywordCluster, method: "keyword" };
  }

  const embedding = await embedText(input);
  if (!embedding) {
    return { cluster: keywordCluster, method: "keyword" };
  }

  const prototypes = await loadTopicPrototypeEmbeddings();
  if (prototypes.size === 0) {
    return { cluster: keywordCluster, method: "keyword", embedding };
  }

  const { cluster, similarity } = nearestTopicCluster(embedding, prototypes);
  if (cluster === "general") {
    return { cluster: keywordCluster, method: "keyword", embedding, similarity };
  }

  return { cluster, method: "embedding", similarity, embedding };
}

export async function enrichEventsWithEmbeddings<T extends { input: string; intent: string; topicCluster: string }>(
  events: T[]
): Promise<(T & { embedding?: number[]; topicCluster: string })[]> {
  if (!hasEmbeddingKey() || events.length === 0) {
    return events;
  }

  const prototypes = await loadTopicPrototypeEmbeddings();
  const texts = events.map((e) => e.input);
  const vectors = await embedTexts(texts);

  return events.map((e, i) => {
    const embedding = vectors[i];
    if (!embedding) return e;

    const { cluster, similarity } = nearestTopicCluster(embedding, prototypes);
    const topicCluster =
      cluster !== "general" && similarity >= SIM_THRESHOLD ? cluster : assignCluster(e.input, e.intent);

    return { ...e, embedding, topicCluster };
  });
}
