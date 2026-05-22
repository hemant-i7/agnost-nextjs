"use client";

import { useCallback, useRef, useState } from "react";

type SeedStep = { step: number; label: string; status: "pending" | "running" | "done" | "skipped" };

type SeedLog = { time: string; text: string; topic?: string };

type Drift = {
  clusterId: string;
  headline: string;
  driftScore: number;
  severity: string;
};

export function SeedPanel({
  onComplete,
  disabled,
}: {
  onComplete?: () => void;
  disabled?: boolean;
}) {
  const [running, setRunning] = useState(false);
  const [pct, setPct] = useState(0);
  const [steps, setSteps] = useState<SeedStep[]>([]);
  const [logs, setLogs] = useState<SeedLog[]>([]);
  const [topics, setTopics] = useState<{ cluster: string; count: number }[]>([]);
  const [driftPreview, setDriftPreview] = useState<Drift[]>([]);
  const esRef = useRef<EventSource | null>(null);

  const pushLog = (text: string, topic?: string) => {
    const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    setLogs((prev) => [{ time, text, topic }, ...prev].slice(0, 12));
  };

  const updateStep = (step: number, patch: Partial<SeedStep>) => {
    setSteps((prev) => {
      const idx = prev.findIndex((s) => s.step === step);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], ...patch };
        return next;
      }
      return [...prev, { step, label: patch.label ?? "", status: patch.status ?? "pending" }].sort(
        (a, b) => a.step - b.step
      );
    });
  };

  const stop = useCallback(() => {
    esRef.current?.close();
    esRef.current = null;
    setRunning(false);
  }, []);

  const start = useCallback(() => {
    if (running || disabled) return;
    stop();
    setRunning(true);
    setPct(0);
    setLogs([]);
    setTopics([]);
    setDriftPreview([]);
    setSteps([]);
    // steps populated from SSE init (4 or 5 depending on embeddings)

    const es = new EventSource("/api/seed/synthetic/stream?count=500");
    esRef.current = es;

    es.onmessage = (ev) => {
      const d = JSON.parse(ev.data);

      if (d.phase === "init") {
        pushLog(
          `Starting · ${d.total} turns${d.embeddings ? ` · ${d.embeddingModel}` : " · keyword mode"}`
        );
      }
      if (d.phase === "step") {
        updateStep(d.step, { label: d.label, status: d.status });
        if (d.status === "running") {
          setSteps((prev) => {
            if (prev.some((s) => s.step === d.step)) return prev;
            return [...prev, { step: d.step, label: d.label, status: "running" as const }].sort(
              (a, b) => a.step - b.step
            );
          });
          pushLog(d.label);
        }
        if (d.status === "done" && d.topics) {
          setTopics(d.topics);
          pushLog(`Generated ${d.topics.length} topic buckets`);
        }
        if (d.status === "skipped") pushLog(`Skipped: ${d.reason ?? "n/a"}`);
      }
      if (d.phase === "embed") {
        setPct(d.pct);
        if (d.embedded % 100 === 0 || d.embedded === d.total) {
          pushLog(`Embedded ${d.embedded}/${d.total}`);
        }
      }
      if (d.phase === "ingest") {
        setPct(d.pct);
        if (d.written % 100 === 0 || d.written === d.total) {
          const cloud = d.cloudStored != null ? ` · cloud ${d.cloudStored}` : "";
          pushLog(`Ingested ${d.written}/${d.total}${cloud}`, d.topic);
        }
      }
      if (d.phase === "analyze") {
        pushLog(
          `Clustered ${d.clusters} topics · ${d.insights} insights · ${d.driftAlerts} drift (${d.driftMethod ?? "term"})${d.cloudEmbeddings != null ? ` · ${d.cloudEmbeddings} in Supabase` : ""}`
        );
      }
      if (d.phase === "complete") {
        setPct(100);
        setDriftPreview(d.drift ?? []);
        pushLog(`Done · ${d.seeded} turns · ${d.conversations} conversations`);
        pushLog(d.hint ?? "");
        es.close();
        setRunning(false);
        onComplete?.();
      }
      if (d.phase === "error") {
        pushLog(`Error: ${d.error}`);
        es.close();
        setRunning(false);
      }
    };

    es.onerror = () => {
      pushLog("Stream connection lost");
      stop();
    };
  }, [disabled, onComplete, running, stop]);

  const stepIcon = (s: SeedStep["status"]) => {
    if (s === "done") return "check_circle";
    if (s === "running") return "progress_activity";
    if (s === "skipped") return "remove_circle";
    return "radio_button_unchecked";
  };

  return (
    <div className="panel">
      <div className="panel-head">
        <span className="panel-title">
          <span className="material-symbols-outlined">database</span>
          Live seed
        </span>
        <div className="flex gap-1">
          {running ? (
            <button type="button" className="btn" onClick={stop}>
              Stop
            </button>
          ) : (
            <button type="button" className="btn btn-accent" onClick={start} disabled={disabled}>
              <span className="material-symbols-outlined">play_arrow</span>
              Seed 500
            </button>
          )}
        </div>
      </div>

      <div className="p-3 space-y-3">
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${pct}%` }} />
        </div>
        <p className="text-[11px] text-on-surface-faint mono">
          {running ? `${pct}% ${pct < 100 ? "processing…" : "done"}` : "Idle · builds 14-day dataset for drift demo"}
        </p>

        <div className="space-y-1.5">
          {steps.map((s) => (
            <div key={s.step} className="seed-step flex items-center gap-2 text-[12px]">
              <span
                className={`material-symbols-outlined text-[16px]! ${
                  s.status === "done" ? "text-success" : s.status === "running" ? "text-accent animate-spin" : "text-on-surface-faint"
                }`}
              >
                {stepIcon(s.status)}
              </span>
              <span className={s.status === "pending" ? "text-on-surface-faint" : ""}>{s.label}</span>
            </div>
          ))}
        </div>

        {topics.length > 0 && (
          <div className="flex flex-wrap gap-1 pt-1">
            {topics.slice(0, 6).map((t) => (
              <span key={t.cluster} className="badge mono">
                {t.cluster.replace(/_/g, " ")} · {t.count}
              </span>
            ))}
          </div>
        )}

        {driftPreview.length > 0 && (
          <div className="border border-surface-border-subtle p-2 bg-surface-raised">
            <p className="section-label mb-1.5">Drift detected</p>
            {driftPreview.slice(0, 2).map((d) => (
              <p key={d.clusterId} className="text-[12px] text-on-surface-muted">
                {(d.driftScore * 100).toFixed(0)}% · {d.headline}
              </p>
            ))}
          </div>
        )}

        {logs.length > 0 && (
          <div className="seed-log border border-surface-border-subtle max-h-[140px] overflow-y-auto">
            {logs.map((l, i) => (
              <div key={i} className="seed-log-row flex gap-2 px-3 py-1.5 text-[11px]">
                <span className="mono text-on-surface-faint shrink-0">{l.time}</span>
                <span className="text-on-surface-muted truncate">{l.text}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
