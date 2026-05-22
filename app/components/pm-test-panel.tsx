"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CHAT_SUGGESTIONS } from "@/lib/chat-suggestions";
import {
  CONVERSATION_ID_KEY,
  getOrCreateConversationId,
  getOrCreateUserId,
} from "@/lib/dashboard";
import type { EventRecord } from "@/lib/event-store";

type TurnAnalytics = {
  intent: string;
  inputSentiment: string;
  inputSentimentScore: number;
  outputSentiment: string;
  topicCluster: string;
  clusterMethod?: "embedding" | "keyword";
  embeddingSimilarity?: number;
  vectorStored?: boolean;
  urgent?: boolean;
};

type ChatTurn = {
  id: string;
  role: "user" | "assistant";
  text: string;
  analytics?: TurnAnalytics;
  fromStore?: boolean;
};

function sentimentBadge(s: string) {
  if (s === "positive") return "badge-pos";
  if (s === "negative") return "badge-neg";
  if (s === "mixed") return "badge-mix";
  return "badge-neu";
}

function eventAnalytics(e: EventRecord): TurnAnalytics {
  return {
    intent: e.intent,
    inputSentiment: e.inputSentiment,
    inputSentimentScore: e.inputSentimentScore,
    outputSentiment: e.outputSentiment,
    topicCluster: e.topicCluster,
    clusterMethod: e.embedding?.length ? "embedding" : "keyword",
    vectorStored: true,
  };
}

function eventsToTurns(events: EventRecord[]): ChatTurn[] {
  const chronological = [...events].reverse();
  const turns: ChatTurn[] = [];
  for (const e of chronological) {
    turns.push({
      id: `${e.eventId}-u`,
      role: "user",
      text: e.input,
      analytics: eventAnalytics(e),
      fromStore: true,
    });
    turns.push({
      id: `${e.eventId}-a`,
      role: "assistant",
      text: e.output,
      fromStore: true,
    });
  }
  return turns;
}

export function PmTestPanel({
  onTurn,
  disabled,
  refreshKey = 0,
}: {
  onTurn?: () => void;
  disabled?: boolean;
  refreshKey?: number;
}) {
  const [storeTurns, setStoreTurns] = useState<ChatTurn[]>([]);
  const [recentEvents, setRecentEvents] = useState<EventRecord[]>([]);
  const [sessionTurns, setSessionTurns] = useState<ChatTurn[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [activeGroup, setActiveGroup] = useState(CHAT_SUGGESTIONS[0].id);
  const [convId, setConvId] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const turnIndex = sessionTurns.filter((t) => t.role === "user").length;

  const loadRecent = useCallback(async () => {
    const d = await fetch("/api/analytics/logs?limit=20").then((r) => r.json());
    const items = (d.items ?? []) as EventRecord[];
    setRecentEvents(items);
    setStoreTurns(eventsToTurns(items));
  }, []);

  useEffect(() => {
    setConvId(getOrCreateConversationId());
    loadRecent();
  }, [loadRecent]);

  useEffect(() => {
    if (refreshKey > 0) loadRecent();
  }, [refreshKey, loadRecent]);

  useEffect(() => {
    const id = setInterval(loadRecent, 4000);
    return () => clearInterval(id);
  }, [loadRecent]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [storeTurns, sessionTurns, busy]);

  const send = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || busy || disabled) return;

      setMessage("");
      setBusy(true);
      const userTurn: ChatTurn = { id: crypto.randomUUID(), role: "user", text: trimmed };
      setSessionTurns((prev) => [...prev, userTurn]);

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: trimmed,
            userId: getOrCreateUserId(),
            conversationId: convId || getOrCreateConversationId(),
            turnIndex,
          }),
        });
        const d = await res.json();
        if (!d.success) throw new Error(d.error);

        setSessionTurns((prev) => {
          const withUserAnalytics = prev.map((t, i) =>
            i === prev.length - 1 && t.role === "user" ? { ...t, analytics: d.analytics } : t
          );
          return [
            ...withUserAnalytics,
            {
              id: crypto.randomUUID(),
              role: "assistant" as const,
              text: d.response,
            },
          ];
        });
        await loadRecent();
        onTurn?.();
      } catch (e) {
        setSessionTurns((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            text: e instanceof Error ? e.message : "Request failed",
          },
        ]);
      } finally {
        setBusy(false);
      }
    },
    [busy, convId, disabled, loadRecent, onTurn, turnIndex]
  );

  const newConversation = () => {
    const id = crypto.randomUUID();
    sessionStorage.setItem(CONVERSATION_ID_KEY, id);
    setConvId(id);
    setSessionTurns([]);
    setMessage("");
  };

  const group = CHAT_SUGGESTIONS.find((g) => g.id === activeGroup) ?? CHAT_SUGGESTIONS[0];

  const realPrompts = recentEvents
    .filter((e) => e.topicCluster === group.topic)
    .map((e) => e.input)
    .filter((text, i, arr) => arr.indexOf(text) === i)
    .slice(0, 4);

  const chips = realPrompts.length > 0 ? realPrompts : group.prompts;
  const chipsLabel = realPrompts.length > 0 ? "Recent ingests" : "Sample prompts";

  const displayTurns = [...storeTurns, ...sessionTurns];
  const lastAnalytics = [...displayTurns].reverse().find((t) => t.analytics)?.analytics;

  return (
    <div className="panel flex flex-col pm-test-panel">
      <div className="panel-head">
        <span className="panel-title">
          <span className="material-symbols-outlined">science</span>
          PM test panel
        </span>
        <div className="flex gap-1 items-center">
          {recentEvents.length > 0 && (
            <span className="badge mono">{recentEvents.length} ingested</span>
          )}
          <button type="button" className="btn" onClick={newConversation} disabled={busy}>
            <span className="material-symbols-outlined">add_comment</span>
            New chat
          </button>
        </div>
      </div>

      <div ref={scrollRef} className="chat-scroll flex-1 p-3 space-y-3 overflow-y-auto">
        {displayTurns.length === 0 ? (
          <div className="empty py-10">
            <span className="material-symbols-outlined">forum</span>
            <p className="text-[12px] max-w-[280px]">
              Send a message or start auto feed — ingested turns appear here from Supabase in real time.
            </p>
          </div>
        ) : (
          displayTurns.map((t) => (
            <div key={t.id} className={`chat-row ${t.role === "user" ? "chat-row-user" : "chat-row-bot"}`}>
              <div className={`chat-bubble ${t.role === "user" ? "chat-bubble-user" : "chat-bubble-bot"}`}>
                {t.text}
              </div>
              {t.analytics && t.role === "user" && (
                <div className="chat-meta flex gap-1 flex-wrap mt-1">
                  <span className={`badge ${sentimentBadge(t.analytics.inputSentiment)}`}>
                    {t.analytics.inputSentiment}
                  </span>
                  <span className="badge mono">{t.analytics.intent}</span>
                  <span className="badge mono">{t.analytics.topicCluster}</span>
                  {t.analytics.clusterMethod === "embedding" && (
                    <span className="badge badge-pos mono">
                      embed {t.analytics.embeddingSimilarity?.toFixed(2) ?? "✓"}
                    </span>
                  )}
                  {t.fromStore && <span className="badge mono">live</span>}
                  {t.analytics.urgent && <span className="badge badge-neg">urgent</span>}
                </div>
              )}
            </div>
          ))
        )}
        {busy && (
          <div className="chat-row chat-row-bot">
            <div className="chat-bubble chat-bubble-bot chat-typing">
              <span className="typing-dot" />
              <span className="typing-dot" />
              <span className="typing-dot" />
            </div>
          </div>
        )}
      </div>

      {lastAnalytics && (
        <div className="border-t border-surface-border-subtle px-3 py-2 flex items-center gap-2 text-[11px] text-on-surface-faint flex-wrap">
          <span className="material-symbols-outlined text-success text-[14px]!">check_circle</span>
          Last turn indexed · cluster{" "}
          <span className="mono text-on-surface-muted">{lastAnalytics.topicCluster}</span>
          {lastAnalytics.clusterMethod === "embedding" && (
            <> · <span className="badge badge-pos mono">GPT embed</span></>
          )}
          {lastAnalytics.vectorStored && <> · <span className="badge mono">supabase ✓</span></>}
          · score <span className="mono">{lastAnalytics.inputSentimentScore}</span>
        </div>
      )}

      <div className="border-t border-surface-border p-3 space-y-3">
        <div className="flex gap-1 overflow-x-auto pb-0.5">
          {CHAT_SUGGESTIONS.map((g) => {
            const count = recentEvents.filter((e) => e.topicCluster === g.topic).length;
            return (
              <button
                key={g.id}
                type="button"
                className={`suggestion-tab ${activeGroup === g.id ? "suggestion-tab-on" : ""}`}
                onClick={() => setActiveGroup(g.id)}
              >
                <span className="material-symbols-outlined">{g.icon}</span>
                {g.label}
                {count > 0 && <span className="suggestion-tab-count mono">{count}</span>}
              </button>
            );
          })}
        </div>
        <div>
          <p className="section-label mb-1.5">{chipsLabel}</p>
          <div className="flex flex-wrap gap-1">
            {chips.map((p) => (
              <button
                key={p}
                type="button"
                className={`suggestion-chip ${realPrompts.includes(p) ? "suggestion-chip-live" : ""}`}
                onClick={() => send(p)}
                disabled={busy || disabled}
                title={p}
              >
                {p}
              </button>
            ))}
          </div>
        </div>
        <div className="flex gap-1">
          <input
            className="input flex-1 py-1"
            placeholder="Type a user message to test…"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && send(message)}
            disabled={busy || disabled}
          />
          <button type="button" className="btn btn-accent px-2" onClick={() => send(message)} disabled={busy || disabled}>
            <span className="material-symbols-outlined">send</span>
          </button>
        </div>
      </div>
    </div>
  );
}
