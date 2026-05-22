import { NextResponse } from "next/server";
import { clusterEvents } from "@/lib/analytics-engine";
import { detectClusterDrift } from "@/lib/drift";
import { EMBEDDING_MODEL, hasEmbeddingKey } from "@/lib/embeddings";
import { loadEventsForAnalytics } from "@/lib/load-events";
import { getVectorStoreStats, hasVectorStore } from "@/lib/vector-store";

export async function GET() {
  const { events, source } = await loadEventsForAnalytics();
  const analytics = clusterEvents(events);
  const drift = detectClusterDrift(events);
  const embeddedCount = events.filter((e) => e.embedding?.length).length;
  const vectorStore = await getVectorStoreStats();

  return NextResponse.json({
    success: true,
    ...analytics,
    drift,
    dataSource: source,
    embeddings: {
      enabled: hasEmbeddingKey(),
      model: hasEmbeddingKey() ? EMBEDDING_MODEL : null,
      embeddedTurns: embeddedCount,
      totalTurns: events.length,
      vectorStore: hasVectorStore()
        ? {
            provider: vectorStore.provider,
            cloudCount: vectorStore.cloudCount,
            error: vectorStore.error,
          }
        : null,
    },
  });
}
