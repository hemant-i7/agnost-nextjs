import type { EventRecord } from "./event-store";

export type TopicCluster = {
  id: string;
  label: string;
  keywords: string[];
  count: number;
  pct: number;
  avgSentiment: number;
  negativePct: number;
  sampleInputs: string[];
};

export type PmInsight = {
  id: string;
  headline: string;
  detail: string;
  severity: "info" | "warning" | "critical";
  clusterId: string;
  pct: number;
  recommendedAction?: string;
  sampleQuote?: string;
  turnCount?: number;
  negativePct?: number;
};

export type AnalyticsResult = {
  totalConversations: number;
  totalTurns: number;
  clusters: TopicCluster[];
  insights: PmInsight[];
  sentimentBreakdown: Record<string, number>;
};

const TOPIC_DEFINITIONS: {
  id: string;
  label: string;
  keywords: RegExp;
}[] = [
  { id: "refund_churn", label: "Refunds & cancellation", keywords: /refund|cancel|subscription|churn|competitor/i },
  { id: "password_reset", label: "Password resets", keywords: /password|reset|login|log in|forgot/i },
  { id: "billing", label: "Billing & pricing", keywords: /billing|pricing|cost|payment|invoice|plan|charged/i },
  { id: "feature_request", label: "Feature requests", keywords: /feature|request|add|wish|integration|api|webhook|slack|csv/i },
  { id: "checkout_errors", label: "Checkout errors", keywords: /checkout|gateway|timeout|payment declined|purchase/i },
  { id: "product_quality", label: "Product quality issues", keywords: /slow|broken|bug|fail|terrible|worst|furious|annoying|search/i },
  { id: "security", label: "Security & compliance", keywords: /security|compliance|gdpr|privacy|data/i },
  { id: "support_success", label: "Support resolution", keywords: /thanks|thank|fixed|perfect|excellent|helped|amazing|love/i },
  { id: "onboarding", label: "Onboarding & how-to", keywords: /hello|hi|what can you|how|help|confused|first time/i },
  { id: "general", label: "General", keywords: /.*/ },
];

function assignCluster(input: string, intent: string): string {
  const text = `${input} ${intent}`;
  for (const def of TOPIC_DEFINITIONS) {
    if (def.id === "general") continue;
    if (def.keywords.test(text)) return def.id;
  }
  return "general";
}

export function clusterEvents(events: EventRecord[]): AnalyticsResult {
  const conversationIds = new Set(events.map((e) => e.conversationId));
  const totalTurns = events.length;

  const byCluster = new Map<string, EventRecord[]>();
  for (const event of events) {
    const cluster = event.topicCluster || assignCluster(event.input, event.intent);
    const list = byCluster.get(cluster) ?? [];
    list.push(event);
    byCluster.set(cluster, list);
  }

  const clusters: TopicCluster[] = TOPIC_DEFINITIONS.map((def) => {
    const items = byCluster.get(def.id) ?? [];
    const count = items.length;
    const avgSentiment =
      count === 0
        ? 0
        : items.reduce((s, e) => s + e.inputSentimentScore, 0) / count;
    const negativePct =
      count === 0
        ? 0
        : (items.filter((e) => e.inputSentiment === "negative" || e.inputSentiment === "mixed").length / count) * 100;

    return {
      id: def.id,
      label: def.label,
      keywords: def.keywords.source.replace(/\\b|\\/gi, "").split("|").slice(0, 4),
      count,
      pct: totalTurns === 0 ? 0 : (count / totalTurns) * 100,
      avgSentiment: Math.round(avgSentiment * 10) / 10,
      negativePct: Math.round(negativePct),
      sampleInputs: items.slice(0, 3).map((e) => e.input),
    };
  }).filter((c) => c.count > 0 || c.id === "general");

  const insights = generateInsights(clusters, totalTurns, conversationIds.size);

  const sentimentBreakdown: Record<string, number> = {};
  for (const e of events) {
    sentimentBreakdown[e.inputSentiment] = (sentimentBreakdown[e.inputSentiment] ?? 0) + 1;
  }

  return {
    totalConversations: conversationIds.size,
    totalTurns,
    clusters: clusters.sort((a, b) => b.count - a.count),
    insights,
    sentimentBreakdown,
  };
}

function generateInsights(
  clusters: TopicCluster[],
  totalTurns: number,
  totalConversations: number
): PmInsight[] {
  if (totalTurns === 0) return [];

  const insights: PmInsight[] = [];

  const refund = clusters.find((c) => c.id === "refund_churn");
  if (refund && refund.count >= 1) {
    insights.push({
      id: "ins-refund",
      headline: `${Math.round(refund.pct)}% of turns mention refunds or cancellation`,
      detail: `${refund.count} turns · avg sentiment ${refund.avgSentiment} · ${refund.negativePct}% negative/mixed`,
      severity: refund.pct >= 15 || refund.negativePct > 50 ? "critical" : refund.pct >= 5 ? "warning" : "info",
      clusterId: refund.id,
      pct: refund.pct,
      turnCount: refund.count,
      negativePct: refund.negativePct,
      sampleQuote: refund.sampleInputs[0],
      recommendedAction: "Review retention playbook; add proactive refund policy FAQ before cancel flow.",
    });
  }

  const checkout = clusters.find((c) => c.id === "checkout_errors");
  if (checkout && checkout.count >= 1) {
    insights.push({
      id: "ins-checkout",
      headline: `${checkout.count} checkout error reports (${Math.round(checkout.pct)}%)`,
      detail: `Watch for gateway vs generic failures — drift detection flags sub-topic shifts.`,
      severity: checkout.negativePct > 40 ? "critical" : "warning",
      clusterId: checkout.id,
      pct: checkout.pct,
      turnCount: checkout.count,
      negativePct: checkout.negativePct,
      sampleQuote: checkout.sampleInputs[0],
      recommendedAction: "Prioritize payment gateway monitoring; alert eng if >10% of turns mention checkout.",
    });
  }

  const quality = clusters.find((c) => c.id === "product_quality");
  if (quality && quality.count >= 1) {
    insights.push({
      id: "ins-quality",
      headline: `${Math.round(quality.pct)}% of users report product quality issues`,
      detail: `${quality.negativePct}% negative/mixed · ${quality.count} turns in cluster.`,
      severity: quality.pct >= 10 ? "critical" : "warning",
      clusterId: quality.id,
      pct: quality.pct,
      turnCount: quality.count,
      negativePct: quality.negativePct,
      sampleQuote: quality.sampleInputs[0],
      recommendedAction: "Triage with eng leads; correlate with recent deploys.",
    });
  }

  const features = clusters.find((c) => c.id === "feature_request");
  if (features && features.count >= 1) {
    insights.push({
      id: "ins-feature",
      headline: `Feature demand: ${features.count} requests (${Math.round(features.pct)}%)`,
      detail: `Emerging roadmap signal — sample themes in quotes below.`,
      severity: "info",
      clusterId: features.id,
      pct: features.pct,
      turnCount: features.count,
      sampleQuote: features.sampleInputs[0],
      recommendedAction: "Aggregate into roadmap review; tag by integration vs UX requests.",
    });
  }

  const billing = clusters.find((c) => c.id === "billing");
  if (billing && billing.count >= 1) {
    insights.push({
      id: "ins-billing",
      headline: `${Math.round(billing.pct)}% of conversations touch billing/pricing`,
      detail: `Avg sentiment ${billing.avgSentiment} across ${billing.count} turns.`,
      severity: billing.avgSentiment < 0 ? "warning" : "info",
      clusterId: billing.id,
      pct: billing.pct,
      turnCount: billing.count,
      sampleQuote: billing.sampleInputs[0],
      recommendedAction: "Clarify pricing page; add invoice explainer in-app.",
    });
  }

  const password = clusters.find((c) => c.id === "password_reset");
  if (password && password.count >= 1) {
    insights.push({
      id: "ins-password",
      headline: `${password.count} password / login issues (${Math.round(password.pct)}%)`,
      detail: `Auth friction drives support volume — monitor reset email deliverability.`,
      severity: password.count >= 3 ? "warning" : "info",
      clusterId: password.id,
      pct: password.pct,
      turnCount: password.count,
      sampleQuote: password.sampleInputs[0],
      recommendedAction: "Audit auth email logs; add self-serve reset status page.",
    });
  }

  const success = clusters.find((c) => c.id === "support_success");
  if (success && success.count >= 1) {
    insights.push({
      id: "ins-success",
      headline: `${Math.round(success.pct)}% positive resolution signals`,
      detail: `${success.count} turns with praise or confirmed fix.`,
      severity: "info",
      clusterId: success.id,
      pct: success.pct,
      turnCount: success.count,
      sampleQuote: success.sampleInputs[0],
      recommendedAction: "Capture winning support patterns for agent training data.",
    });
  }

  const security = clusters.find((c) => c.id === "security");
  if (security && security.count >= 1) {
    insights.push({
      id: "ins-security",
      headline: `${security.count} security/compliance questions`,
      detail: `Enterprise buyers often ask GDPR, SOC2, PII handling early in eval.`,
      severity: "info",
      clusterId: security.id,
      pct: security.pct,
      turnCount: security.count,
      sampleQuote: security.sampleInputs[0],
      recommendedAction: "Ensure trust center link in agent system prompt.",
    });
  }

  if (insights.length === 0 && totalTurns > 0) {
    insights.push({
      id: "ins-baseline",
      headline: `${totalConversations} conversations, ${totalTurns} turns ingested`,
      detail: "Send messages in the PM panel — each turn embeds and syncs to Supabase in real time.",
      severity: "info",
      clusterId: "general",
      pct: 100,
    });
  }

  return insights.sort((a, b) => {
    const rank = { critical: 0, warning: 1, info: 2 };
    return rank[a.severity] - rank[b.severity] || b.pct - a.pct;
  });
}

export { assignCluster };
