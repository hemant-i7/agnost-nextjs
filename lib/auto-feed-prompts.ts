import { CHAT_SUGGESTIONS } from "./chat-suggestions";

export type FeedPrompt = { text: string; topic: string; label: string };

export const AUTO_FEED_PROMPTS: FeedPrompt[] = CHAT_SUGGESTIONS.flatMap((g) =>
  g.prompts.map((text) => ({ text, topic: g.topic, label: g.label }))
);

export const FEED_INTERVALS = [
  { id: "15s", label: "15 sec", ms: 15_000 },
  { id: "30s", label: "30 sec", ms: 30_000 },
  { id: "1m", label: "1 min", ms: 60_000 },
] as const;

export type FeedIntervalId = (typeof FEED_INTERVALS)[number]["id"];

export function pickRandomPrompt(): FeedPrompt {
  return AUTO_FEED_PROMPTS[Math.floor(Math.random() * AUTO_FEED_PROMPTS.length)];
}
