import { NextRequest, NextResponse } from "next/server";
import { persistTurn } from "@/lib/persist-turn";
import { hasEmbeddingKey, resolveCluster } from "@/lib/embeddings";
import {
  findDuplicateTurn,
  preprocessMessage,
} from "@/lib/preprocess-turn";
import { analyzeSentiment, detectIntent, mockReply } from "@/lib/sentiment";
import { hasVectorStore } from "@/lib/vector-store";

async function processTurn(
  userId: string,
  conversationId: string,
  message: string,
  turnIndex: number,
  agentName = "chat",
  preprocess?: ReturnType<typeof preprocessMessage>
) {
  if (!hasEmbeddingKey()) {
    throw new Error("OPENAI_API_KEY is required for real-time embedding pipeline");
  }
  if (!hasVectorStore()) {
    throw new Error("Supabase is not configured (SUPABASE_URL + key)");
  }

  const inputSentiment = analyzeSentiment(message);
  const intent = detectIntent(message);
  const startMs = Date.now();
  const output = mockReply(message, inputSentiment);
  const outputSentiment = analyzeSentiment(output);
  const { cluster: topicCluster, method: clusterMethod, similarity, embedding } =
    await resolveCluster(message, intent);
  const latencyMs = Date.now() - startMs;

  if (!embedding?.length) {
    throw new Error("Failed to generate embedding — check OPENAI_API_KEY");
  }

  const eventId = crypto.randomUUID();
  const event = {
    eventId,
    conversationId,
    userId,
    agentName,
    input: message,
    output,
    success: true,
    latencyMs,
    timestamp: Date.now(),
    intent,
    inputSentiment: inputSentiment.label,
    inputSentimentScore: inputSentiment.score,
    outputSentiment: outputSentiment.label,
    topicCluster,
    embedding,
  };

  const { vectorStored } = await persistTurn(event);

  return {
    message,
    response: output,
    analytics: {
      intent,
      inputSentiment: inputSentiment.label,
      inputSentimentScore: inputSentiment.score,
      outputSentiment: outputSentiment.label,
      outputSentimentScore: outputSentiment.score,
      urgent: inputSentiment.urgent,
      topicCluster,
      clusterMethod,
      embeddingSimilarity: similarity,
      vectorStored,
      turnIndex,
      latencyMs,
      piiScrubbed: preprocess?.piiScrubbed ?? false,
      language: preprocess?.language ?? "en",
    },
  };
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const userId = body.userId as string | undefined;
  const conversationId = body.conversationId as string | undefined;

  if (!userId || !conversationId) {
    return NextResponse.json(
      { success: false, error: "userId and conversationId are required" },
      { status: 400 }
    );
  }

  const message = body.message as string | undefined;
  const turnIndex = Number(body.turnIndex) || 0;

  if (!message?.trim()) {
    return NextResponse.json(
      { success: false, error: "message is required" },
      { status: 400 }
    );
  }

  try {
    const pre = preprocessMessage(message.trim());

    if (!pre.languageSupported) {
      return NextResponse.json(
        {
          success: false,
          error: "Unsupported language — v1 pipeline is English-only",
          preprocessing: { language: pre.language },
        },
        { status: 422 }
      );
    }

    const { duplicate } = await findDuplicateTurn(conversationId, pre.text);
    if (duplicate) {
      return NextResponse.json({
        success: true,
        duplicated: true,
        response: "Duplicate turn skipped (same message in this conversation within the last hour).",
        analytics: {
          topicCluster: "general",
          inputSentiment: "neutral",
          inputSentimentScore: 0,
          deduplicated: true,
          language: pre.language,
          piiScrubbed: pre.piiScrubbed,
        },
      });
    }

    const turn = await processTurn(userId, conversationId, pre.text, turnIndex, "chat", pre);
    return NextResponse.json({
      success: true,
      response: turn.response,
      analytics: turn.analytics,
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: String(err) }, { status: 503 });
  }
}
