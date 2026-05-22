import { promises as fs } from "fs";
import path from "path";

export type EventRecord = {
  eventId: string;
  conversationId: string;
  userId: string;
  agentName: string;
  input: string;
  output: string;
  success: boolean;
  latencyMs: number;
  timestamp: number;
  intent: string;
  inputSentiment: string;
  inputSentimentScore: number;
  outputSentiment: string;
  topicCluster: string;
  /** text-embedding-3-small vector when OPENAI_API_KEY is set */
  embedding?: number[];
};

const DATA_DIR = path.join(process.cwd(), "data");
const EVENTS_FILE = path.join(DATA_DIR, "events.json");
const MAX_EVENTS = 5000;

export async function loadEvents(): Promise<EventRecord[]> {
  try {
    const raw = await fs.readFile(EVENTS_FILE, "utf-8");
    return JSON.parse(raw) as EventRecord[];
  } catch {
    return [];
  }
}

export async function appendEvent(event: EventRecord): Promise<void> {
  const events = await loadEvents();
  events.unshift(event);
  await writeEvents(events);
}

export async function appendEvents(batch: EventRecord[]): Promise<void> {
  if (batch.length === 0) return;
  const events = await loadEvents();
  events.unshift(...batch);
  await writeEvents(events);
}

export async function replaceEvents(events: EventRecord[]): Promise<void> {
  await writeEvents(events.slice(0, MAX_EVENTS));
}

export async function clearEvents(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(EVENTS_FILE, "[]");
}

async function writeEvents(events: EventRecord[]): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(EVENTS_FILE, JSON.stringify(events.slice(0, MAX_EVENTS), null, 2));
}
