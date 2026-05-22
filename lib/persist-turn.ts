import { appendEvent, appendEvents, type EventRecord } from "./event-store";
import { upsertTurnToVectorStore, upsertTurnsBatch } from "./vector-store";

export async function persistTurn(event: EventRecord): Promise<{ vectorStored: boolean }> {
  await appendEvent(event);
  const vs = await upsertTurnToVectorStore(event);
  return { vectorStored: vs.ok };
}

export async function persistTurnBatch(events: EventRecord[]): Promise<{ vectorStored: number }> {
  await appendEvents(events);
  const vs = await upsertTurnsBatch(events);
  return { vectorStored: vs.stored };
}
