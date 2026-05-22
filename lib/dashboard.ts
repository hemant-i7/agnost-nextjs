export const USER_ID_KEY = "sa-user-id";
export const CONVERSATION_ID_KEY = "sa-conversation-id";
export const DASHBOARD_KEY = "sa-dashboard";

export type SentimentLabel = "positive" | "negative" | "neutral" | "mixed";

export type AnalyticsMeta = {
  intent: string;
  inputSentiment: SentimentLabel;
  inputSentimentScore: number;
  outputSentiment: SentimentLabel;
  outputSentimentScore: number;
  urgent: boolean;
};

export type Activity = {
  id: string;
  timestamp: number;
  input: string;
  output: string;
  conversationId: string;
  analytics?: AnalyticsMeta;
  failed?: boolean;
};

export type DashboardStore = {
  conversationIds: string[];
  activities: Activity[];
  failedCalls: number;
};

export function getOrCreateUserId(): string {
  if (typeof window === "undefined") return "";
  let id = localStorage.getItem(USER_ID_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(USER_ID_KEY, id);
  }
  return id;
}

export function getOrCreateConversationId(): string {
  if (typeof window === "undefined") return "";
  let id = sessionStorage.getItem(CONVERSATION_ID_KEY);
  if (!id) {
    id = crypto.randomUUID();
    sessionStorage.setItem(CONVERSATION_ID_KEY, id);
  }
  return id;
}

export function loadStore(): DashboardStore {
  if (typeof window === "undefined") {
    return { conversationIds: [], activities: [], failedCalls: 0 };
  }
  try {
    const raw = localStorage.getItem(DASHBOARD_KEY);
    if (raw) return JSON.parse(raw) as DashboardStore;
  } catch {
    /* ignore */
  }
  return { conversationIds: [], activities: [], failedCalls: 0 };
}

export function saveStore(store: DashboardStore) {
  if (typeof window !== "undefined") {
    localStorage.setItem(DASHBOARD_KEY, JSON.stringify(store));
  }
}

export function timeAgo(ts: number): string {
  const sec = Math.floor((Date.now() - ts) / 1000);
  if (sec < 10) return "just now";
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  return `${hr}h ago`;
}

export type IntentDef = {
  id: string;
  dotColor: string;
  title: string;
  description: string;
  match: (input: string, analyticsIntent?: string) => boolean;
};

export const INTENT_CATALOG: IntentDef[] = [
  {
    id: "security",
    dotColor: "bg-blue-500",
    title: "Data security or compliance question",
    description:
      "User asks about data handling, privacy, GDPR, SOC2, or security practices.",
    match: (t) => /security|compliance|gdpr|privacy|soc|data protection/i.test(t),
  },
  {
    id: "pricing",
    dotColor: "bg-red-500",
    title: "Pricing or cost concern",
    description: "User questions pricing, plans, discounts, or whether the product is worth the cost.",
    match: (t) => /pricing|price|cost|expensive|plan|billing/i.test(t),
  },
  {
    id: "roi",
    dotColor: "bg-orange-500",
    title: "ROI or value skepticism",
    description: "User doubts value, ROI, or whether the product will deliver outcomes.",
    match: (t) => /roi|value|worth|skeptic|justify/i.test(t),
  },
  {
    id: "churn",
    dotColor: "bg-red-500",
    title: "Considering competitor or cancellation",
    description: "User mentions canceling, switching vendors, or evaluating alternatives.",
    match: (t, i) => i === "churn_risk" || /cancel|competitor|subscription|switch/i.test(t),
  },
  {
    id: "feature",
    dotColor: "bg-emerald-500",
    title: "Feature request",
    description: "User requests a new capability or improvement to the product.",
    match: (t) => /feature|request|add support|wish/i.test(t),
  },
  {
    id: "integration",
    dotColor: "bg-orange-500",
    title: "Integration concern",
    description: "User has questions about APIs, webhooks, or connecting other tools.",
    match: (t) => /integration|api|webhook|connect|plugin/i.test(t),
  },
  {
    id: "success",
    dotColor: "bg-emerald-500",
    title: "Successful automation outcome",
    description: "User reports success, resolution, or positive outcome from automation.",
    match: (t, i) => i === "praise" || i === "gratitude" || /perfect|fixed|amazing|excellent|thanks/i.test(t),
  },
  {
    id: "support",
    dotColor: "bg-blue-400",
    title: "Product how-to or support",
    description: "User needs help using the product or understanding how something works.",
    match: (t, i) => i === "support" || i === "question" || /how|help|confused|explain/i.test(t),
  },
  {
    id: "complaint",
    dotColor: "bg-red-400",
    title: "Product complaint or frustration",
    description: "User expresses frustration, bugs, slowness, or poor experience.",
    match: (t, i) => i === "complaint" || /furious|worst|terrible|slow|broken|annoying/i.test(t),
  },
  {
    id: "general",
    dotColor: "bg-zinc-500",
    title: "General conversation",
    description: "Greetings, small talk, or messages that do not match a specific intent.",
    match: () => true,
  },
];

export function appendTurnsToStore(
  turns: { message: string; response: string; analytics?: AnalyticsMeta }[],
  conversationId: string
): DashboardStore {
  const prev = loadStore();
  const newActivities: Activity[] = turns.map((turn) => ({
    id: crypto.randomUUID(),
    timestamp: Date.now(),
    input: turn.message,
    output: turn.response,
    conversationId,
    analytics: turn.analytics,
  }));
  const next: DashboardStore = {
    conversationIds: prev.conversationIds.includes(conversationId)
      ? prev.conversationIds
      : [...prev.conversationIds, conversationId],
    activities: [...newActivities.reverse(), ...prev.activities].slice(0, 100),
    failedCalls: prev.failedCalls,
  };
  saveStore(next);
  return next;
}

export function classifyActivity(activity: Activity): string {
  const text = activity.input;
  const analyticsIntent = activity.analytics?.intent;
  for (const intent of INTENT_CATALOG) {
    if (intent.id === "general") continue;
    if (intent.match(text, analyticsIntent)) return intent.id;
  }
  return "general";
}
