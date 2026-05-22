"use client";

import { useCallback, useEffect, useState } from "react";
import { InsightsLink } from "./insights-link";
import {
  fetchInsights,
  getCachedInsights,
  invalidateInsightsCache,
  type InsightsPayload,
  type PmInsight,
} from "@/lib/insights-client";

function sevBorder(s: string) {
  if (s === "critical") return "live-insight-critical";
  if (s === "warning") return "live-insight-warning";
  return "live-insight-info";
}

function sevBadge(s: string) {
  if (s === "critical") return "badge-neg";
  if (s === "warning") return "badge-mix";
  return "badge-neu";
}

function applyPayload(d: InsightsPayload) {
  return {
    insights: d.insights ?? [],
    totalTurns: d.totalTurns ?? 0,
  };
}

export function PmInsightsLivePanel({ ingestTick }: { ingestTick: number }) {
  const cached = getCachedInsights();
  const initial = cached ? applyPayload(cached) : { insights: [] as PmInsight[], totalTurns: 0 };

  const [insights, setInsights] = useState(initial.insights);
  const [totalTurns, setTotalTurns] = useState(initial.totalTurns);
  const [processing, setProcessing] = useState(false);
  const [updated, setUpdated] = useState("");

  const load = useCallback(async (force = false) => {
    const d = await fetchInsights({ force });
    setInsights(d.insights ?? []);
    setTotalTurns(d.totalTurns ?? 0);
    setUpdated(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
  }, []);

  useEffect(() => {
    load(true);
    const id = setInterval(() => load(true), 4000);
    return () => clearInterval(id);
  }, [load]);

  useEffect(() => {
    if (ingestTick === 0) return;
    setProcessing(true);
    invalidateInsightsCache();
    load(true).finally(() => setProcessing(false));
  }, [ingestTick, load]);

  const top = insights[0];

  return (
    <div className="panel live-insights-panel">
      <div className="live-insights-head">
        <div className="live-insights-head-main">
          <span className="panel-title">
            <span className="material-symbols-outlined">insights</span>
            PM insights
          </span>
          <span className={`live-status ${processing ? "live-status-busy" : "live-status-idle"}`}>
            {processing ? "Processing" : "Live"}
          </span>
        </div>
        <p className="live-insights-summary mono">
          Updated {updated || "—"} · {totalTurns} turns
        </p>
      </div>

      <div className="live-insights-body">
        <div className={`live-insight-card ${top ? sevBorder(top.severity) : ""}`}>
          {!top ? (
            <p className="live-insight-empty">
              No insights yet. Send a message or start the auto feed to populate analytics.
            </p>
          ) : (
            <>
              <div className="live-insight-head">
                <span className={`badge ${sevBadge(top.severity)}`}>{top.severity}</span>
                <span className="badge mono">{Math.round(top.pct)}% volume</span>
                {top.turnCount != null && <span className="badge mono">{top.turnCount} turns</span>}
              </div>
              <p className="live-insight-headline">{top.headline}</p>
              <p className="live-insight-detail">{top.detail}</p>
              {top.sampleQuote && (
                <blockquote className="live-insight-quote">&ldquo;{top.sampleQuote}&rdquo;</blockquote>
              )}
              {top.recommendedAction && (
                <p className="live-insight-action">{top.recommendedAction}</p>
              )}
              <div className="live-insight-foot">
                <InsightsLink className="btn btn-accent live-insight-link">
                  View all insights
                  <span className="material-symbols-outlined">arrow_forward</span>
                </InsightsLink>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
