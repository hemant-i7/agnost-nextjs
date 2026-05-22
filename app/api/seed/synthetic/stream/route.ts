import { NextRequest } from "next/server";
import { clusterEvents } from "@/lib/analytics-engine";
import { detectClusterDrift } from "@/lib/drift";
import { EMBEDDING_MODEL, enrichEventsWithEmbeddings, hasEmbeddingKey } from "@/lib/embeddings";
import { clearEvents, loadEvents } from "@/lib/event-store";
import { persistTurnBatch } from "@/lib/persist-turn";
import { generateSyntheticEvents, topicBreakdown } from "@/lib/synthetic-seed";
import { clearVectorStore, getVectorStoreStats, hasVectorStore } from "@/lib/vector-store";

const BATCH = 25;

function sse(data: object): string {
  return `data: ${JSON.stringify(data)}\n\n`;
}

export async function GET(req: NextRequest) {
  const count = Math.min(Number(req.nextUrl.searchParams.get("count")) || 500, 500);
  const useEmbeddings = hasEmbeddingKey();
  const totalSteps = useEmbeddings ? 5 : 4;

  const stream = new ReadableStream({
    async start(controller) {
      const enc = new TextEncoder();
      const send = (payload: object) => controller.enqueue(enc.encode(sse(payload)));

      try {
        send({
          phase: "init",
          message: "Preparing synthetic dataset…",
          total: count,
          steps: totalSteps,
          embeddings: useEmbeddings,
          embeddingModel: useEmbeddings ? EMBEDDING_MODEL : null,
          vectorStore: hasVectorStore() ? "supabase-pgvector" : "local-only",
        });

        send({ phase: "step", step: 1, label: "Clear event store", status: "running" });
        await clearEvents();
        if (hasVectorStore()) await clearVectorStore();
        send({ phase: "step", step: 1, label: "Clear event store", status: "done" });

        send({ phase: "step", step: 2, label: "Generate conversations (8 topics × 14 days)", status: "running" });
        let events = generateSyntheticEvents(count);
        const topics = topicBreakdown(events);
        send({
          phase: "step",
          step: 2,
          label: "Generate conversations (8 topics × 14 days)",
          status: "done",
          topics,
        });

        if (useEmbeddings) {
          send({
            phase: "step",
            step: 3,
            label: `Embed with ${EMBEDDING_MODEL}`,
            status: "running",
          });
          const enriched: typeof events = [];
          for (let i = 0; i < events.length; i += BATCH) {
            const batch = events.slice(i, i + BATCH);
            const withEmb = await enrichEventsWithEmbeddings(batch);
            enriched.push(...withEmb);
            send({
              phase: "embed",
              embedded: Math.min(i + BATCH, events.length),
              total: count,
              pct: Math.round((Math.min(i + BATCH, events.length) / count) * 100),
              sample: batch[0]?.input?.slice(0, 50) ?? "",
            });
            await new Promise((r) => setTimeout(r, 20));
          }
          events = enriched;
          send({ phase: "step", step: 3, label: `Embed with ${EMBEDDING_MODEL}`, status: "done" });
        }

        const ingestStep = useEmbeddings ? 4 : 3;
        send({
          phase: "step",
          step: ingestStep,
          label: hasVectorStore()
            ? "Ingest → local JSON + Supabase pgvector"
            : "Ingest turns into analytics store",
          status: "running",
        });
        await clearEvents();
        if (hasVectorStore()) await clearVectorStore();
        let cloudStored = 0;
        for (let i = 0; i < events.length; i += BATCH) {
          const batch = events.slice(i, i + BATCH);
          const { vectorStored } = await persistTurnBatch(batch);
          cloudStored += vectorStored;
          const written = Math.min(i + BATCH, events.length);
          send({
            phase: "ingest",
            written,
            total: count,
            pct: Math.round((written / count) * 100),
            sample: batch[0]?.input ?? "",
            topic: batch[0]?.topicCluster ?? "",
            cloudStored: hasVectorStore() ? cloudStored : undefined,
            daySpread: "Week 0 → Week 1 (drift demo on checkout_errors)",
          });
          await new Promise((r) => setTimeout(r, 40));
        }
        send({
          phase: "step",
          step: ingestStep,
          label: hasVectorStore()
            ? "Ingest → local JSON + Supabase pgvector"
            : "Ingest turns into analytics store",
          status: "done",
        });

        const analyzeStep = useEmbeddings ? 5 : 4;
        send({
          phase: "step",
          step: analyzeStep,
          label: "Cluster topics, drift & PM insights",
          status: "running",
        });
        const stored = await loadEvents();
        const drift = detectClusterDrift(stored);
        const analytics = clusterEvents(stored);
        const vs = await getVectorStoreStats();
        send({
          phase: "analyze",
          clusters: analytics.clusters.length,
          insights: analytics.insights.length,
          driftAlerts: drift.length,
          driftMethod: stored.some((e) => e.embedding?.length) ? "embedding" : "term",
          cloudEmbeddings: vs.cloudCount,
        });
        send({
          phase: "step",
          step: analyzeStep,
          label: "Cluster topics, drift & PM insights",
          status: "done",
        });

        send({
          phase: "complete",
          seeded: stored.length,
          conversations: new Set(stored.map((e) => e.conversationId)).size,
          drift,
          insights: analytics.insights.slice(0, 4),
          clusters: analytics.clusters.slice(0, 6),
          embeddings: useEmbeddings,
          vectorStore: vs.enabled ? { provider: vs.provider, count: vs.cloudCount } : null,
          hint: "checkout_errors drift: generic failures → payment gateway timeout",
        });
      } catch (err) {
        send({ phase: "error", error: err instanceof Error ? err.message : String(err) });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
