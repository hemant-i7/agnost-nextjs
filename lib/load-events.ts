import { loadEvents as loadLocalEvents } from "./event-store";
import type { EventRecord } from "./event-store";
import { getVectorStoreStats, hasVectorStore, loadTurnsFromVectorStore } from "./vector-store";

/** Supabase is source of truth when configured; otherwise local JSON. */
export async function loadEventsForAnalytics(): Promise<{
  events: EventRecord[];
  source: "supabase" | "local";
}> {
  if (hasVectorStore()) {
    const cloud = await loadTurnsFromVectorStore();
    if (cloud.length > 0) return { events: cloud, source: "supabase" };
  }
  return { events: await loadLocalEvents(), source: "local" };
}

export async function clearAllData(): Promise<{ local: boolean; cloud: boolean }> {
  const { clearEvents } = await import("./event-store");
  const { clearVectorStore } = await import("./vector-store");
  await clearEvents();
  if (hasVectorStore()) await clearVectorStore();
  return { local: true, cloud: hasVectorStore() };
}
