import type { EventRecord } from "./event-store";

type TopicTemplate = {
  cluster: string;
  intent: string;
  sentiment: "positive" | "negative" | "neutral" | "mixed";
  score: number;
  inputs: string[];
  /** Week 0 = older, week 1 = recent — different phrasing for drift demo */
  weekVariant?: { older: string[]; recent: string[] };
};

const TEMPLATES: TopicTemplate[] = [
  {
    cluster: "refund_churn",
    intent: "churn_risk",
    sentiment: "negative",
    score: -2,
    inputs: [
      "I want a refund for last month's charge",
      "Cancel my subscription immediately",
      "How do I get my money back?",
      "I'm switching to a competitor unless you fix billing",
    ],
  },
  {
    cluster: "password_reset",
    intent: "support",
    sentiment: "neutral",
    score: 0,
    inputs: [
      "I forgot my password and the reset email never arrived",
      "Password reset link expired, need a new one",
      "Can't log in after password change",
      "How do I reset my account password?",
    ],
  },
  {
    cluster: "billing",
    intent: "support",
    sentiment: "negative",
    score: -1,
    inputs: [
      "Why was I charged twice this month?",
      "I don't understand the invoice breakdown",
      "My plan says $29 but I was billed $49",
      "Where can I see payment history?",
    ],
  },
  {
    cluster: "feature_request",
    intent: "general",
    sentiment: "positive",
    score: 1,
    inputs: [
      "Can you add Slack integration?",
      "I'd love export to CSV for analytics",
      "Please add dark mode to the mobile app",
      "Is there an API for webhooks?",
    ],
  },
  {
    cluster: "checkout_errors",
    intent: "complaint",
    sentiment: "negative",
    score: -2,
    weekVariant: {
      older: [
        "Checkout failed at step 3 with unknown error",
        "Payment declined during checkout process",
        "Can't complete purchase, checkout keeps spinning",
      ],
      recent: [
        "Payment gateway timeout during checkout",
        "Stripe gateway timeout at checkout — order not placed",
        "Checkout hangs on payment gateway step",
        "Gateway timeout when submitting card at checkout",
      ],
    },
    inputs: ["Checkout failed at step 3", "Payment declined during checkout"],
  },
  {
    cluster: "product_quality",
    intent: "complaint",
    sentiment: "negative",
    score: -3,
    inputs: [
      "The app is extremely slow today",
      "Search is broken and returns no results",
      "Nothing works after the latest update",
    ],
  },
  {
    cluster: "security",
    intent: "question",
    sentiment: "neutral",
    score: 0,
    inputs: [
      "Is my data GDPR compliant?",
      "How do you store customer PII?",
      "Do you have SOC2 certification?",
    ],
  },
  {
    cluster: "support_success",
    intent: "gratitude",
    sentiment: "positive",
    score: 2,
    inputs: [
      "Thanks, that fixed my issue!",
      "Perfect, exactly what I needed",
      "Great support, problem resolved",
    ],
  },
];

function reply(input: string): string {
  return `Mock assistant: acknowledged "${input.slice(0, 60)}${input.length > 60 ? "…" : ""}"`;
}

export function generateSyntheticEvents(count = 500): EventRecord[] {
  const now = Date.now();
  const events: EventRecord[] = [];
  const conversations = Math.ceil(count / 3);

  for (let i = 0; i < count; i++) {
    const template = TEMPLATES[i % TEMPLATES.length];
    const convIndex = i % conversations;
    const userId = `user_${convIndex % 80}`;
    const conversationId = `conv_${Math.floor(convIndex / 2)}`;

    const dayOffset = Math.floor((i / count) * 14);
    const isRecentWeek = dayOffset >= 7;
    let input: string;

    if (template.weekVariant) {
      const pool = isRecentWeek ? template.weekVariant.recent : template.weekVariant.older;
      input = pool[i % pool.length];
    } else {
      input = template.inputs[i % template.inputs.length];
    }

    const timestamp = now - (13 - dayOffset) * 24 * 60 * 60 * 1000 - (i % 60) * 60_000;

    events.push({
      eventId: `syn_${i}_${crypto.randomUUID().slice(0, 8)}`,
      conversationId,
      userId,
      agentName: "chat",
      input,
      output: reply(input),
      success: true,
      latencyMs: 5 + (i % 20),
      timestamp,
      intent: template.intent,
      inputSentiment: template.sentiment,
      inputSentimentScore: template.score,
      outputSentiment: "neutral",
      topicCluster: template.cluster,
    });
  }

  return events.sort((a, b) => b.timestamp - a.timestamp);
}

export function topicBreakdown(events: EventRecord[]): { cluster: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const e of events) {
    counts.set(e.topicCluster, (counts.get(e.topicCluster) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([cluster, count]) => ({ cluster, count }))
    .sort((a, b) => b.count - a.count);
}

export const SEED_TOPICS = TEMPLATES.map((t) => t.cluster);

export async function generateWithOpenAI(count: number): Promise<EventRecord[] | null> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return null;

  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0.9,
        messages: [
          {
            role: "system",
            content: `Generate ${Math.min(count, 50)} realistic short user messages for a SaaS support bot. Spread across: refunds, password reset, billing, feature requests, checkout errors (older: generic checkout fail; recent: payment gateway timeout), bugs, security, praise. Return JSON array: [{input, topicCluster, sentiment, score}]. topicCluster one of: refund_churn, password_reset, billing, feature_request, checkout_errors, product_quality, security, support_success.`,
          },
        ],
        response_format: { type: "json_object" },
      }),
    });

    if (!res.ok) return null;
    const data = await res.json();
    const content = data.choices?.[0]?.message?.content;
    if (!content) return null;

    const parsed = JSON.parse(content) as { messages?: { input: string; topicCluster: string; sentiment: string; score: number }[] };
    const msgs = parsed.messages ?? (Array.isArray(parsed) ? parsed : []);
    const now = Date.now();

    return msgs.map((m, i) => ({
      eventId: `gpt_${i}_${crypto.randomUUID().slice(0, 8)}`,
      conversationId: `conv_gpt_${i % 40}`,
      userId: `user_gpt_${i % 30}`,
      agentName: "chat",
      input: m.input,
      output: reply(m.input),
      success: true,
      latencyMs: 8,
      timestamp: now - i * 3600_000,
      intent: "general",
      inputSentiment: m.sentiment ?? "neutral",
      inputSentimentScore: m.score ?? 0,
      outputSentiment: "neutral",
      topicCluster: m.topicCluster ?? "general",
    }));
  } catch {
    return null;
  }
}
