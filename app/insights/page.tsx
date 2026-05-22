"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Shell, TopBar } from "../components/sidebar";
import {
  fetchInsights,
  getCachedInsights,
  type InsightCluster,
  type InsightDrift,
  type InsightsPayload,
  type PmInsight,
} from "@/lib/insights-client";

function sevBorder(s: string) {
  if (s === "critical") return "border-l-error";
  if (s === "warning") return "border-l-warning";
  return "border-l-surface-border";
}

function sevBadge(s: string) {
  if (s === "critical") return "badge-neg";
  if (s === "warning") return "badge-mix";
  return "badge-neu";
}

function stateFromPayload(d: InsightsPayload) {
  return {
    insights: d.insights ?? [],
    clusters: d.clusters ?? [],
    drift: d.drift ?? [],
    sentiment: d.sentimentBreakdown ?? {},
    totals: { turns: d.totalTurns ?? 0, convs: d.totalConversations ?? 0 },
  };
}

export default function InsightsPage() {
  const cached = getCachedInsights();
  const initial = cached
    ? stateFromPayload(cached)
    : {
        insights: [] as PmInsight[],
        clusters: [] as InsightCluster[],
        drift: [] as InsightDrift[],
        sentiment: {} as Record<string, number>,
        totals: { turns: 0, convs: 0 },
      };

  const [insights, setInsights] = useState(initial.insights);
  const [clusters, setClusters] = useState(initial.clusters);
  const [drift, setDrift] = useState(initial.drift);
  const [sentiment, setSentiment] = useState(initial.sentiment);
  const [totals, setTotals] = useState(initial.totals);
  const [filter, setFilter] = useState<"all" | "critical" | "warning" | "info">("all");
  const [updated, setUpdated] = useState(cached ? new Date().toLocaleTimeString() : "");
  const [hydrating, setHydrating] = useState(!cached);

  const apply = useCallback((d: InsightsPayload) => {
    const next = stateFromPayload(d);
    setInsights(next.insights);
    setClusters(next.clusters);
    setDrift(next.drift);
    setSentiment(next.sentiment);
    setTotals(next.totals);
    setUpdated(new Date().toLocaleTimeString());
    setHydrating(false);
  }, []);

  useEffect(() => {
    if (cached) apply(cached);
    fetchInsights({ force: true }).then(apply);
    const id = setInterval(() => fetchInsights({ force: true }).then(apply), 4000);
    return () => clearInterval(id);
  }, [apply, cached]);

  const filtered =
    filter === "all" ? insights : insights.filter((i) => i.severity === filter);

  const sentimentTotal = Object.values(sentiment).reduce((a, b) => a + b, 0);

  return (
    <Shell>
      <TopBar icon="insights" title="Sentiment OS · PM Insights">
        <span className="badge mono">{hydrating ? "syncing…" : `live · ${updated}`}</span>
        <Link href="/" className="btn">
          <span className="material-symbols-outlined">dashboard</span>
          Command Center
        </Link>
      </TopBar>

      <div className="flex-1 overflow-y-auto page-content space-y-3">
        <div className="grid grid-cols-5 gap-3">
          {[
            ["Turns", totals.turns],
            ["Conversations", totals.convs],
            ["Insights", insights.length],
            ["Critical", insights.filter((i) => i.severity === "critical").length],
            ["Drift alerts", drift.length],
          ].map(([l, v]) => (
            <div key={l as string} className="metric">
              <p className="metric-label">{l}</p>
              <p className="metric-value">{v}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-12 gap-3">
          <div className="col-span-8 space-y-3">
            <div className="panel">
              <div className="panel-head">
                <span className="panel-title">
                  <span className="material-symbols-outlined">lightbulb</span>
                  Actionable insights
                </span>
                <div className="chip-group">
                  {(["all", "critical", "warning", "info"] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      className={`chip ${filter === f ? "chip-on" : ""}`}
                      onClick={() => setFilter(f)}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>
              <div className="p-3 space-y-3">
                {filtered.length === 0 ? (
                  <div className="empty py-10">
                    <span className="material-symbols-outlined">insights</span>
                    <p className="text-[12px]">Start auto feed on Command Center or send PM panel messages</p>
                    <Link href="/" className="btn btn-accent mt-2">
                      Go to Command Center
                    </Link>
                  </div>
                ) : (
                  filtered.map((i) => (
                    <div
                      key={i.id}
                      className={`p-3 border border-surface-border-subtle border-l-2 ${sevBorder(i.severity)}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[13px] font-medium">{i.headline}</p>
                        <span className={`badge ${sevBadge(i.severity)} shrink-0`}>{i.severity}</span>
                      </div>
                      <p className="text-[12px] text-on-surface-muted mt-1">{i.detail}</p>
                      <div className="mt-2">
                        <div className="insight-bar-track">
                          <div className="insight-bar-fill" style={{ width: `${Math.min(i.pct, 100)}%` }} />
                        </div>
                        <div className="flex gap-2 mt-1 text-[10px] text-on-surface-faint">
                          <span className="mono">{Math.round(i.pct)}% of volume</span>
                          {i.turnCount != null && <span className="mono">{i.turnCount} turns</span>}
                          {i.negativePct != null && <span className="mono">{i.negativePct}% negative</span>}
                          <span className="mono">{i.clusterId}</span>
                        </div>
                      </div>
                      {i.sampleQuote && (
                        <blockquote className="mt-2 pl-2 border-l border-surface-border text-[11px] text-on-surface-muted italic">
                          &ldquo;{i.sampleQuote}&rdquo;
                        </blockquote>
                      )}
                      {i.recommendedAction && (
                        <div className="mt-2 p-2 bg-surface-raised border border-surface-border-subtle">
                          <p className="section-label mb-1">Recommended action</p>
                          <p className="text-[11px]">{i.recommendedAction}</p>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            {drift.length > 0 && (
              <div className="panel">
                <div className="panel-head panel-title">
                  <span className="material-symbols-outlined">timeline</span>
                  Cluster drift (linked)
                </div>
                <div className="p-3 space-y-2">
                  {drift.map((d) => (
                    <div key={d.clusterId} className={`p-2 border-l-2 ${sevBorder(d.severity)}`}>
                      <p className="text-[12px] font-medium">{d.headline}</p>
                      <p className="text-[11px] text-on-surface-muted">{d.detail}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="col-span-4 space-y-3">
            <div className="panel">
              <div className="panel-head panel-title">
                <span className="material-symbols-outlined">mood</span>
                Sentiment mix
              </div>
              <div className="p-3 space-y-2">
                {sentimentTotal === 0 ? (
                  <p className="text-[11px] text-on-surface-muted">No data yet</p>
                ) : (
                  Object.entries(sentiment).map(([label, count]) => (
                    <div key={label}>
                      <div className="flex justify-between text-[11px] mb-1">
                        <span className="capitalize">{label}</span>
                        <span className="mono">{Math.round((count / sentimentTotal) * 100)}%</span>
                      </div>
                      <div className="insight-bar-track">
                        <div
                          className={`insight-bar-fill insight-bar-${label}`}
                          style={{ width: `${(count / sentimentTotal) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="panel">
              <div className="panel-head panel-title">
                <span className="material-symbols-outlined">hub</span>
                Cluster breakdown
              </div>
              {clusters.length === 0 ? (
                <p className="text-[11px] text-on-surface-muted p-3">Waiting for ingest…</p>
              ) : (
                clusters.map((c) => (
                  <div key={c.id} className="px-3 py-2 border-b border-surface-border-subtle last:border-0">
                    <div className="flex justify-between text-[12px]">
                      <span className="truncate">{c.label}</span>
                      <span className="mono shrink-0">{c.count}</span>
                    </div>
                    <div className="flex gap-2 text-[10px] text-on-surface-faint mt-0.5">
                      <span className="mono">{Math.round(c.pct)}%</span>
                      <span className="mono">sent {c.avgSentiment}</span>
                      <span className="mono">{c.negativePct}% neg</span>
                    </div>
                    {c.sampleInputs[0] && (
                      <p className="text-[10px] text-on-surface-muted truncate mt-1">
                        {c.sampleInputs[0]}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </Shell>
  );
}
