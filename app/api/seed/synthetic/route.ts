import { NextRequest, NextResponse } from "next/server";
import { enrichEventsWithEmbeddings, EMBEDDING_MODEL, hasEmbeddingKey } from "@/lib/embeddings";
import { replaceEvents } from "@/lib/event-store";
import { upsertTurnsBatch } from "@/lib/vector-store";
import { generateSyntheticEvents, generateWithOpenAI } from "@/lib/synthetic-seed";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const count = Math.min(Number(body.count) || 500, 500);
  const useOpenAI = body.useOpenAI === true && !!process.env.OPENAI_API_KEY;

  let events = useOpenAI ? await generateWithOpenAI(count) : null;
  let source: "openai" | "template" = "template";

  if (events && events.length > 0) {
    source = "openai";
    while (events.length < count) {
      events.push(...generateSyntheticEvents(count - events.length));
    }
    events = events.slice(0, count);
  } else {
    events = generateSyntheticEvents(count);
  }

  if (hasEmbeddingKey()) {
    events = await enrichEventsWithEmbeddings(events);
  }

  await replaceEvents(events);
  const cloud = await upsertTurnsBatch(events);

  return NextResponse.json({
    success: true,
    seeded: events.length,
    source,
    conversations: new Set(events.map((e) => e.conversationId)).size,
    embeddings: hasEmbeddingKey(),
    embeddingModel: hasEmbeddingKey() ? EMBEDDING_MODEL : null,
    cloudEmbeddingsStored: cloud.stored,
    hint: "Checkout errors cluster spans two weeks for drift demo",
  });
}
