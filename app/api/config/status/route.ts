import { NextResponse } from "next/server";
import { EMBEDDING_MODEL, hasEmbeddingKey } from "@/lib/embeddings";
import { getVectorStoreStats, hasVectorStore } from "@/lib/vector-store";

export async function GET() {
  const vectorStore = await getVectorStoreStats();
  return NextResponse.json({
    success: true,
    openai: hasEmbeddingKey(),
    embeddingModel: hasEmbeddingKey() ? EMBEDDING_MODEL : null,
    supabase: hasVectorStore(),
    vectorStore,
    realtime: hasEmbeddingKey() && hasVectorStore(),
  });
}
