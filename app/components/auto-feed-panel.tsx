"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FEED_INTERVALS, pickRandomPrompt, type FeedIntervalId } from "@/lib/auto-feed-prompts";
import { getOrCreateUserId } from "@/lib/dashboard";

type FeedLog = {
  id: string;
  time: string;
  text: string;
  topic: string;
  cluster: string;
  ok: boolean;
  method?: string;
};

const PIPELINE = [
  { id: "ingest", label: "Ingest", icon: "input" },
  { id: "embed", label: "Embed", icon: "hub" },
  { id: "cluster", label: "Cluster", icon: "category" },
  { id: "store", label: "Supabase", icon: "cloud_upload" },
] as const;

export function AutoFeedPanel({
  onFeed,
  disabled,
}: {
  onFeed?: () => void;
  disabled?: boolean;
}) {
  const [intervalId, setIntervalId] = useState<FeedIntervalId>("15s");
  const [running, setRunning] = useState(false);
  const [fedCount, setFedCount] = useState(0);
  const [failCount, setFailCount] = useState(0);
  const [nextIn, setNextIn] = useState(0);
  const [logs, setLogs] = useState<FeedLog[]>([]);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [activeStep, setActiveStep] = useState<number>(-1);
  const [lastOk, setLastOk] = useState<FeedLog | null>(null);
  const convRef = useRef(crypto.randomUUID());
  const turnRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const nextAtRef = useRef(0);
  const startedAtRef = useRef<number | null>(null);

  const intervalMs = FEED_INTERVALS.find((i) => i.id === intervalId)?.ms ?? 60_000;
  const intervalLabel = FEED_INTERVALS.find((i) => i.id === intervalId)?.label ?? "1 min";
  const progressPct = running && intervalMs > 0 ? Math.round(((intervalMs - nextIn) / intervalMs) * 100) : 0;

  useEffect(() => {
    fetch("/api/config/status")
      .then((r) => r.json())
      .then((d) => setReady(!!d.realtime))
      .catch(() => setReady(false));
  }, []);

  const pushLog = (entry: Omit<FeedLog, "id">) => {
    const row: FeedLog = { ...entry, id: crypto.randomUUID() };
    setLogs((prev) => [row, ...prev].slice(0, 10));
    if (entry.ok) setLastOk(row);
  };

  const animatePipeline = async () => {
    for (let i = 0; i < PIPELINE.length; i++) {
      setActiveStep(i);
      await new Promise((r) => setTimeout(r, 100));
    }
    setActiveStep(-1);
  };

  const feedOnce = useCallback(async () => {
    if (busy || disabled) return;
    setBusy(true);
    const prompt = pickRandomPrompt();
    if (turnRef.current > 0 && turnRef.current % 4 === 0) {
      convRef.current = crypto.randomUUID();
      turnRef.current = 0;
    }
    await animatePipeline();
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: prompt.text,
          userId: getOrCreateUserId(),
          conversationId: convRef.current,
          turnIndex: turnRef.current++,
        }),
      });
      const d = await res.json();
      if (!d.success) throw new Error(d.error);
      setFedCount((c) => c + 1);
      pushLog({
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
        text: prompt.text,
        topic: prompt.label,
        cluster: d.analytics?.topicCluster ?? prompt.topic,
        ok: true,
        method: d.analytics?.clusterMethod,
      });
      onFeed?.();
    } catch (e) {
      setFailCount((c) => c + 1);
      pushLog({
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
        text: e instanceof Error ? e.message : "Ingest failed",
        topic: prompt.label,
        cluster: prompt.topic,
        ok: false,
      });
    } finally {
      setBusy(false);
      if (running) {
        nextAtRef.current = Date.now() + intervalMs;
        setNextIn(intervalMs);
      }
    }
  }, [busy, disabled, intervalMs, onFeed, running]);

  const stop = useCallback(() => {
    setRunning(false);
    startedAtRef.current = null;
    if (timerRef.current) clearInterval(timerRef.current);
    if (countdownRef.current) clearInterval(countdownRef.current);
    timerRef.current = null;
    countdownRef.current = null;
    setNextIn(0);
    setActiveStep(-1);
  }, []);

  const start = useCallback(() => {
    stop();
    setRunning(true);
    startedAtRef.current = Date.now();
    nextAtRef.current = Date.now() + intervalMs;
    setNextIn(intervalMs);
    feedOnce();
    timerRef.current = setInterval(feedOnce, intervalMs);
    countdownRef.current = setInterval(() => {
      setNextIn(Math.max(0, nextAtRef.current - Date.now()));
    }, 250);
  }, [feedOnce, intervalMs, stop]);

  useEffect(() => () => stop(), [stop]);

  useEffect(() => {
    if (running) {
      stop();
      start();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intervalId]);

  const fmtCountdown = (ms: number) => {
    const s = Math.ceil(ms / 1000);
    const m = Math.floor(s / 60);
    const r = s % 60;
    return m > 0 ? `${m}:${r.toString().padStart(2, "0")}` : `${r}s`;
  };

  const uptime =
    running && startedAtRef.current
      ? fmtCountdown(Date.now() - startedAtRef.current)
      : null;

  return (
    <div className="panel feed-panel">
      <div className="panel-head">
        <div>
          <span className="panel-title">
            <span className="material-symbols-outlined">rss_feed</span>
            Production ingest simulator
          </span>
          <p className="text-[10px] text-on-surface-faint mt-0.5">
            Streams agent turns on an interval — same path as live traffic
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`feed-status ${running ? "feed-status-live" : ready ? "feed-status-ready" : "feed-status-off"}`}>
            <span className="feed-status-dot" />
            {running ? "STREAMING" : ready ? "READY" : "OFFLINE"}
          </span>
        </div>
      </div>

      <div className="feed-body">
        <div className="feed-metrics">
          <div className="feed-metric">
            <p className="feed-metric-value">{fedCount}</p>
            <p className="feed-metric-label">Ingested</p>
          </div>
          <div className="feed-metric">
            <p className="feed-metric-value">{failCount}</p>
            <p className="feed-metric-label">Failed</p>
          </div>
          <div className="feed-metric">
            <p className="feed-metric-value mono">{intervalLabel}</p>
            <p className="feed-metric-label">Interval</p>
          </div>
          <div className="feed-metric">
            <p className="feed-metric-value mono">{running ? fmtCountdown(nextIn) : "—"}</p>
            <p className="feed-metric-label">Next tick</p>
          </div>
        </div>

        <div className="feed-pipeline">
          {PIPELINE.map((step, i) => (
            <div key={step.id} className="feed-pipeline-step">
              <div
                className={`feed-pipeline-node ${
                  activeStep === i ? "feed-pipeline-node-active" : fedCount > 0 && activeStep === -1 ? "feed-pipeline-node-done" : ""
                }`}
              >
                <span className="material-symbols-outlined">{step.icon}</span>
              </div>
              <span className="feed-pipeline-label">{step.label}</span>
              {i < PIPELINE.length - 1 && <span className="feed-pipeline-line" />}
            </div>
          ))}
        </div>

        {running && (
          <div className="feed-countdown">
            <div className="flex justify-between text-[11px] mb-1">
              <span className="text-on-surface-muted">Until next ingest</span>
              <span className="mono">{progressPct}% · uptime {uptime}</span>
            </div>
            <div className="progress-track">
              <div className="progress-fill feed-progress-fill" style={{ width: `${progressPct}%` }} />
            </div>
          </div>
        )}

        <div>
          <p className="section-label mb-2">Tick interval</p>
          <div className="feed-intervals">
            {FEED_INTERVALS.map((i) => (
              <button
                key={i.id}
                type="button"
                className={`feed-interval ${intervalId === i.id ? "feed-interval-on" : ""}`}
                onClick={() => setIntervalId(i.id)}
                disabled={running}
              >
                <span className="feed-interval-value">{i.label}</span>
                <span className="feed-interval-hint">prod cadence</span>
              </button>
            ))}
          </div>
        </div>

        <div className="feed-actions">
          {!running ? (
            <button
              type="button"
              className="btn btn-accent feed-btn-primary"
              onClick={start}
              disabled={disabled || busy || !ready}
            >
              <span className="material-symbols-outlined">play_arrow</span>
              Start stream
            </button>
          ) : (
            <button type="button" className="btn feed-btn-primary" onClick={stop}>
              <span className="material-symbols-outlined">stop_circle</span>
              Stop stream
            </button>
          )}
          <button type="button" className="btn" onClick={feedOnce} disabled={disabled || busy || !ready}>
            <span className="material-symbols-outlined">bolt</span>
            Ingest once
          </button>
        </div>

        {!ready && (
          <p className="feed-hint feed-hint-warn">
            Set <span className="mono">OPENAI_API_KEY</span> + Supabase in .env.local to enable streaming.
          </p>
        )}

        {lastOk && (
          <div className="feed-last">
            <p className="section-label mb-1">Last successful ingest</p>
            <p className="text-[12px] truncate">&ldquo;{lastOk.text}&rdquo;</p>
            <div className="flex gap-1 mt-1 flex-wrap">
              <span className="badge mono">{lastOk.cluster}</span>
              {lastOk.method === "embedding" && <span className="badge badge-pos">gpt embed</span>}
              <span className="badge mono">{lastOk.time}</span>
            </div>
          </div>
        )}

        <div>
          <div className="feed-log-head">
            <span>Activity log</span>
            <span className="mono">{logs.length} events</span>
          </div>
          <div className="feed-log">
            {logs.length === 0 ? (
              <p className="text-[11px] text-on-surface-faint p-3 text-center">No ingests yet — start stream or ingest once</p>
            ) : (
              logs.map((l) => (
                <div key={l.id} className={`feed-log-row ${l.ok ? "" : "feed-log-row-err"}`}>
                  <span className={`material-symbols-outlined feed-log-icon ${l.ok ? "text-success" : "text-error"}`}>
                    {l.ok ? "check_circle" : "error"}
                  </span>
                  <span className="mono feed-log-time">{l.time}</span>
                  <span className="feed-log-msg truncate">{l.text}</span>
                  <span className="badge mono shrink-0">{l.cluster.replace(/_/g, " ")}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
