import { createHash } from "crypto";
import { loadEventsForAnalytics } from "./load-events";

export type PreprocessResult = {
  text: string;
  piiScrubbed: boolean;
  language: string;
  languageSupported: boolean;
};

const DEDUP_WINDOW_MS = 60 * 60 * 1000; // 1 hour

/** Redact common PII before embed/store (production stream stage ②). */
export function scrubPII(text: string): { text: string; scrubbed: boolean } {
  let out = text;
  let scrubbed = false;

  const rules: [RegExp, string][] = [
    [/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "[EMAIL]"],
    [/\b(?:\+?\d{1,3}[-.\s]?)?(?:\(?\d{3}\)?[-.\s]?){2}\d{4}\b/g, "[PHONE]"],
    [/\b(?:\d[ -]*?){13,19}\b/g, "[CARD]"],
  ];

  for (const [pattern, replacement] of rules) {
    if (pattern.test(out)) {
      scrubbed = true;
      out = out.replace(pattern, replacement);
    }
  }

  return { text: out, scrubbed };
}

/** Lightweight language gate — not a full CLD3/fastText replacement. */
export function detectLanguage(text: string): { code: string; supported: boolean } {
  const stripped = text.replace(/\s+/g, "");
  if (!stripped.length) return { code: "unknown", supported: true };

  const nonLatin = stripped.replace(/[\u0000-\u024F\s\d\p{P}]/gu, "").length;
  const ratio = nonLatin / stripped.length;

  if (ratio > 0.15) {
    return { code: "non-en", supported: false };
  }
  return { code: "en", supported: true };
}

export function dedupHash(conversationId: string, text: string): string {
  const normalized = text.trim().toLowerCase().replace(/\s+/g, " ");
  return createHash("sha256").update(`${conversationId}:${normalized}`).digest("hex");
}

/** Skip re-ingest if same conversation sent identical text within the window. */
export async function findDuplicateTurn(
  conversationId: string,
  text: string
): Promise<{ duplicate: boolean; hash: string }> {
  const hash = dedupHash(conversationId, text);
  const since = Date.now() - DEDUP_WINDOW_MS;
  const { events } = await loadEventsForAnalytics();

  const duplicate = events.some(
    (e) =>
      e.conversationId === conversationId &&
      e.timestamp >= since &&
      dedupHash(e.conversationId, e.input) === hash
  );

  return { duplicate, hash };
}

export function preprocessMessage(text: string): PreprocessResult {
  const { text: scrubbed, scrubbed: piiScrubbed } = scrubPII(text.trim());
  const { code, supported } = detectLanguage(scrubbed);
  return {
    text: scrubbed,
    piiScrubbed,
    language: code,
    languageSupported: supported,
  };
}
