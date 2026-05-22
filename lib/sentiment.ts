export type SentimentLabel = "positive" | "negative" | "neutral" | "mixed";

export type Sentiment = {
  label: SentimentLabel;
  score: number;
  positiveHits: number;
  negativeHits: number;
  urgent: boolean;
  wordCount: number;
  charCount: number;
};

const POSITIVE = [
  "love", "great", "awesome", "amazing", "thanks", "thank", "happy", "excellent",
  "wonderful", "fantastic", "good", "best", "excited", "glad", "perfect", "helpful",
];
const NEGATIVE = [
  "hate", "terrible", "awful", "bad", "worst", "angry", "furious", "upset", "sad",
  "disappointed", "frustrated", "annoyed", "broken", "useless", "slow", "bug", "fail",
  "cancel", "refund", "complaint", "unacceptable", "ridiculous",
];
const URGENT = ["urgent", "asap", "immediately", "now", "critical", "emergency"];

export function analyzeSentiment(text: string): Sentiment {
  const normalized = text.toLowerCase();
  const tokens = normalized.split(/\s+/).filter(Boolean);
  let positiveHits = 0;
  let negativeHits = 0;

  for (const word of POSITIVE) {
    if (normalized.includes(word)) positiveHits += 1;
  }
  for (const word of NEGATIVE) {
    if (normalized.includes(word)) negativeHits += 1;
  }

  const urgent = URGENT.some((w) => normalized.includes(w));
  const score = positiveHits - negativeHits;

  let label: SentimentLabel = "neutral";
  if (positiveHits > 0 && negativeHits > 0) label = "mixed";
  else if (score > 0) label = "positive";
  else if (score < 0) label = "negative";

  return {
    label,
    score,
    positiveHits,
    negativeHits,
    urgent,
    wordCount: tokens.length,
    charCount: text.length,
  };
}

export function detectIntent(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("?")) return "question";
  if (m.includes("cancel") || m.includes("refund")) return "churn_risk";
  if (m.includes("thank")) return "gratitude";
  if (NEGATIVE.some((w) => m.includes(w))) return "complaint";
  if (POSITIVE.some((w) => m.includes(w))) return "praise";
  if (m.includes("help") || m.includes("how")) return "support";
  return "general";
}

const MOCK_REPLIES: Record<string, string> = {
  "what can you do?":
    "I can answer questions and help you test the sentiment analytics pipeline in this demo.",
  "tell me a joke":
    "Why do programmers prefer dark mode? Because light attracts bugs.",
  "what's the weather in mumbai?":
    "Mock forecast for Mumbai: 32°C, partly cloudy. (Demo only — not real data.)",
  "i love this product, it's amazing!":
    "That's wonderful to hear! Glad the product is working well for you.",
  "this is the worst experience i've ever had.":
    "I'm sorry you're having a rough experience. Let me help troubleshoot right away.",
  "i'm furious — nothing works and support never responds!":
    "I understand your frustration. Let me escalate this as urgent and walk through fixes.",
  "thanks so much, you fixed everything!":
    "You're welcome — happy we could get things sorted.",
  "meh, it's okay i guess.":
    "Thanks for the honest take. What would make it great for you?",
  "i'm confused about how billing works.":
    "Billing overview: plans renew monthly, usage is metered, invoices are in Settings → Billing.",
  "cancel my subscription immediately!":
    "I can help with cancellation. Would you like to pause instead or speak with retention?",
  "i forgot my password and the reset email never arrived":
    "I'll resend the password reset email now. Please check spam and confirm the address on your account.",
  "password reset link expired, need a new one":
    "That link expires after 24 hours. I can issue a fresh reset link — want me to send it now?",
  "can't log in after changing my password":
    "Let's verify the new password was saved and clear any cached sessions. I'll walk you through sign-in again.",
  "payment gateway timeout during checkout":
    "Checkout timed out on our side — your card was not charged. Please retry or use a different payment method.",
  "why was i charged twice this month?":
    "I'll pull up your billing history and check for duplicate charges or proration from a plan change.",
};

export function mockReply(message: string, inputSentiment: Sentiment): string {
  const key = message.trim().toLowerCase();
  if (MOCK_REPLIES[key]) return MOCK_REPLIES[key];

  if (key.includes("hello") || key.includes("hi")) {
    return "Hello! Send any support-style message — it will be analyzed for sentiment, intent, and topic cluster.";
  }
  if (key.includes("help")) {
    return "Try billing, refunds, checkout errors, or feature requests. Each turn updates PM insights and drift metrics.";
  }
  if (key.includes("password") || key.includes("reset") || key.includes("log in")) {
    return "I can help with account access — I'll verify your email and send a new reset link if needed.";
  }
  if (key.includes("refund") || key.includes("cancel")) {
    return "I understand billing is frustrating. Let me review your account and options for refund or plan changes.";
  }
  if (key.includes("checkout") || key.includes("payment") || key.includes("card")) {
    return "Sorry checkout failed — I'll check payment status and make sure you weren't double-charged.";
  }

  if (inputSentiment.label === "positive") {
    return `Great energy in your message! (sentiment +${inputSentiment.score}) — how else can I help?`;
  }
  if (inputSentiment.label === "negative") {
    return `I hear the frustration (sentiment ${inputSentiment.score}). What failed most recently?`;
  }
  if (inputSentiment.label === "mixed") {
    return "Mixed signals noted — both praise and pain points will appear in your analytics dashboard.";
  }

  return `Noted your message (${inputSentiment.wordCount} words, ${inputSentiment.label} tone).`;
}
