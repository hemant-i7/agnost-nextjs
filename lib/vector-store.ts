import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { EventRecord } from "./event-store";

export type VectorStoreInfo = {
  enabled: boolean;
  provider: "supabase-pgvector" | null;
  cloudCount: number;
  error?: string;
};

let client: SupabaseClient | null = null;

function supabaseKey(): string | undefined {
  return (
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.SUPABASE_ANON_KEY?.trim()
  );
}

export function hasVectorStore(): boolean {
  return !!(process.env.SUPABASE_URL?.trim() && supabaseKey());
}

function getClient(): SupabaseClient | null {
  if (!hasVectorStore()) return null;
  const key = supabaseKey();
  if (!key) return null;
  if (!client) {
    client = createClient(process.env.SUPABASE_URL!.trim(), key);
  }
  return client;
}

function toRow(event: EventRecord) {
  return {
    event_id: event.eventId,
    conversation_id: event.conversationId,
    user_id: event.userId,
    agent_name: event.agentName,
    input: event.input,
    output: event.output,
    topic_cluster: event.topicCluster,
    intent: event.intent,
    input_sentiment: event.inputSentiment,
    input_sentiment_score: event.inputSentimentScore,
    timestamp: event.timestamp,
    embedding: event.embedding ?? null,
  };
}

export async function upsertTurnToVectorStore(
  event: EventRecord
): Promise<{ ok: boolean; skipped?: boolean; error?: string }> {
  const sb = getClient();
  if (!sb) return { ok: false, skipped: true };
  if (!event.embedding?.length) return { ok: false, skipped: true, error: "no embedding" };

  const { error } = await sb.from("conversation_turns").upsert(toRow(event), {
    onConflict: "event_id",
  });

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function upsertTurnsBatch(
  events: EventRecord[]
): Promise<{ stored: number; skipped: number; error?: string }> {
  const sb = getClient();
  if (!sb) return { stored: 0, skipped: events.length };

  const withEmb = events.filter((e) => e.embedding?.length);
  if (withEmb.length === 0) return { stored: 0, skipped: events.length };

  const { error } = await sb.from("conversation_turns").upsert(
    withEmb.map(toRow),
    { onConflict: "event_id" }
  );

  if (error) return { stored: 0, skipped: events.length, error: error.message };
  return { stored: withEmb.length, skipped: events.length - withEmb.length };
}

export async function getVectorStoreStats(): Promise<VectorStoreInfo> {
  if (!hasVectorStore()) {
    return { enabled: false, provider: null, cloudCount: 0 };
  }

  const sb = getClient();
  if (!sb) return { enabled: false, provider: null, cloudCount: 0 };

  const { count, error } = await sb
    .from("conversation_turns")
    .select("*", { count: "exact", head: true })
    .not("embedding", "is", null);

  if (error) {
    return {
      enabled: true,
      provider: "supabase-pgvector",
      cloudCount: 0,
      error: error.message,
    };
  }

  return {
    enabled: true,
    provider: "supabase-pgvector",
    cloudCount: count ?? 0,
  };
}

export async function findSimilarTurns(
  embedding: number[],
  limit = 5,
  topicCluster?: string
): Promise<{ eventId: string; input: string; topicCluster: string; similarity: number }[]> {
  const sb = getClient();
  if (!sb || !embedding.length) return [];

  const { data, error } = await sb.rpc("match_turns", {
    query_embedding: embedding,
    match_count: limit,
    filter_cluster: topicCluster ?? null,
  });

  if (error || !data) return [];

  return (data as { event_id: string; input: string; topic_cluster: string; similarity: number }[]).map(
    (r) => ({
      eventId: r.event_id,
      input: r.input,
      topicCluster: r.topic_cluster,
      similarity: r.similarity,
    })
  );
}

export async function clearVectorStore(): Promise<void> {
  const sb = getClient();
  if (!sb) return;
  await sb.from("conversation_turns").delete().neq("event_id", "");
}

type TurnRow = {
  event_id: string;
  conversation_id: string;
  user_id: string;
  agent_name: string;
  input: string;
  output: string | null;
  topic_cluster: string | null;
  intent: string | null;
  input_sentiment: string | null;
  input_sentiment_score: number | null;
  timestamp: number;
  embedding: number[] | string | null;
};

function parseEmbedding(raw: number[] | string | null): number[] | undefined {
  if (!raw) return undefined;
  if (Array.isArray(raw)) return raw;
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw) as number[];
    } catch {
      return undefined;
    }
  }
  return undefined;
}

function rowToEvent(row: TurnRow): EventRecord {
  return {
    eventId: row.event_id,
    conversationId: row.conversation_id,
    userId: row.user_id,
    agentName: row.agent_name ?? "chat",
    input: row.input,
    output: row.output ?? "",
    success: true,
    latencyMs: 0,
    timestamp: row.timestamp,
    intent: row.intent ?? "general",
    inputSentiment: row.input_sentiment ?? "neutral",
    inputSentimentScore: row.input_sentiment_score ?? 0,
    outputSentiment: "neutral",
    topicCluster: row.topic_cluster ?? "general",
    embedding: parseEmbedding(row.embedding),
  };
}

export async function loadTurnsFromVectorStore(limit = 5000): Promise<EventRecord[]> {
  const sb = getClient();
  if (!sb) return [];

  const { data, error } = await sb
    .from("conversation_turns")
    .select("*")
    .order("timestamp", { ascending: false })
    .limit(limit);

  if (error || !data) return [];
  return (data as TurnRow[]).map(rowToEvent);
}
