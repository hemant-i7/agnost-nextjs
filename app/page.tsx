"use client";

import { useCallback, useEffect, useState } from "react";
import { AutoFeedPanel } from "./components/auto-feed-panel";
import { InsightsLink } from "./components/insights-link";
import { LivePipelinePanel } from "./components/live-pipeline-panel";
import { PmInsightsLivePanel } from "./components/pm-insights-live-panel";
import { PmTestPanel } from "./components/pm-test-panel";
import { Shell, Toast, TopBar } from "./components/sidebar";
import { fetchInsights, invalidateInsightsCache } from "@/lib/insights-client";

type Drift = {
  clusterId: string;
  label: string;
  driftScore: number;
  headline: string;
  detail: string;
  severity: string;
  currentTopTerms: string[];
};

type Cluster = { label: string; count: number; pct: number; avgSentiment: number };

type EmbeddingInfo = {
  enabled: boolean;
  model: string | null;
  embeddedTurns: number;
  totalTurns: number;
  vectorStore?: { provider: string; cloudCount: number; error?: string } | null;
};

export default function Home() {
  const [drift, setDrift] = useState<Drift[]>([]);
  const [clusters, setClusters] = useState<Cluster[]>([]);
  const [totals, setTotals] = useState({ turns: 0, convs: 0 });
  const [dataSource, setDataSource] = useState<"supabase" | "local">("local");
  const [embeddings, setEmbeddings] = useState<EmbeddingInfo>({
    enabled: false,
    model: null,
    embeddedTurns: 0,
    totalTurns: 0,
  });
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [ingestTick, setIngestTick] = useState(0);

  const bumpIngest = () => {
    invalidateInsightsCache();
    setIngestTick((t) => t + 1);
    load();
  };

  const toastMsg = (t: string) => {
    setToast(t);
    setTimeout(() => setToast(null), 3500);
  };

  const load = useCallback(async () => {
    const ins = await fetchInsights({ force: true });
    setDrift(ins.drift ?? []);
    setClusters(ins.clusters ?? []);
    setTotals({ turns: ins.totalTurns ?? 0, convs: ins.totalConversations ?? 0 });
    setDataSource((ins.dataSource as "supabase" | "local") ?? "local");
    if (ins.embeddings) setEmbeddings(ins.embeddings);
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(load, 4000);
    return () => clearInterval(id);
  }, [load]);

  const sevBorder = (s: string) =>
    s === "critical" ? "border-l-error" : s === "warning" ? "border-l-warning" : "border-l-surface-border";

  return (
    <Shell>
      <Toast message={toast} />
      <TopBar icon="dashboard" title="Sentiment OS · Command Center" busy={busy}>
        {embeddings.enabled ? (
          <span className="badge badge-pos mono">{embeddings.model}</span>
        ) : (
          <span className="badge badge-neg mono">no openai key</span>
        )}
        {embeddings.vectorStore && (
          <span className="badge mono" title={embeddings.vectorStore.error}>
            supabase · {embeddings.vectorStore.cloudCount}
          </span>
        )}
        <span className="badge mono">{dataSource}</span>
        <InsightsLink className="btn btn-accent">
          <span className="material-symbols-outlined">insights</span>
          PM Insights
        </InsightsLink>
      </TopBar>

      <div className="flex-1 overflow-y-auto page-content space-y-3">
        <div className="grid grid-cols-4 gap-3">
          {[
            ["Turns", totals.turns],
            ["Conversations", totals.convs],
            ["Drift alerts", drift.length],
            ["Clusters", clusters.length],
          ].map(([l, v]) => (
            <div key={l as string} className="metric">
              <p className="metric-label">{l}</p>
              <p className="metric-value">{v}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-12 gap-3">
          <div className="col-span-5 flex flex-col gap-3">
            <PmTestPanel
              disabled={busy}
              refreshKey={ingestTick}
              onTurn={() => {
                bumpIngest();
                toastMsg("Embedded & stored → Supabase");
              }}
            />
            <PmInsightsLivePanel ingestTick={ingestTick} />
          </div>

          <div className="col-span-7 space-y-3">
            <LivePipelinePanel
              disabled={busy}
              onClear={() => {
                load();
                toastMsg("All data cleared");
              }}
            />

            <AutoFeedPanel
              disabled={busy}
              onFeed={() => {
                bumpIngest();
                toastMsg("Ingest complete → Supabase");
              }}
            />

            <div className="panel">
                <div className="panel-head panel-title">
                  <span className="material-symbols-outlined">hub</span>
                  Topic clusters
                </div>
                <div className="table-head grid-cols-[1fr_44px_44px]">
                  <span>Topic</span>
                  <span>n</span>
                  <span>%</span>
                </div>
                {clusters.length === 0 ? (
                  <p className="text-[12px] text-on-surface-muted p-4">Start auto feed or send PM messages</p>
                ) : (
                  clusters.slice(0, 6).map((c) => (
                    <div key={c.label} className="table-row grid-cols-[1fr_44px_44px]">
                      <span className="truncate">{c.label}</span>
                      <span className="mono">{c.count}</span>
                      <span className="mono">{Math.round(c.pct)}</span>
                    </div>
                  ))
                )}
              </div>

            <div className="panel">
              <div className="panel-head">
                <span className="panel-title">
                  <span className="material-symbols-outlined">timeline</span>
                  Cluster drift
                </span>
                <span className="text-[11px] text-on-surface-faint">
                  week-over-week {embeddings.embeddedTurns > 0 ? "embedding" : "term"} cosine
                </span>
              </div>
              <div className="p-3 space-y-3">
                {drift.length === 0 ? (
                  <div className="empty py-8">
                    <span className="material-symbols-outlined">timeline</span>
                    <p className="text-[12px]">Drift appears after 2 weeks of conversation data</p>
                  </div>
                ) : (
                  drift.map((d) => (
                    <div key={d.clusterId} className={`panel p-3 border-l-2 ${sevBorder(d.severity)}`}>
                      <p className="text-[13px] font-medium">{d.headline}</p>
                      <p className="text-[12px] text-on-surface-muted mt-1">{d.detail}</p>
                      <div className="flex gap-1 mt-2 flex-wrap">
                        <span className="badge badge-neg">drift {(d.driftScore * 100).toFixed(0)}%</span>
                        {d.currentTopTerms.slice(0, 4).map((t) => (
                          <span key={t} className="badge mono">
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </Shell>
  );
}
