"use client";

import { useCallback, useEffect, useState } from "react";

type PipelineStatus = {
  openai: boolean;
  supabase: boolean;
  realtime: boolean;
  embeddingModel: string | null;
  vectorStore?: { cloudCount: number; error?: string };
};

export function LivePipelinePanel({
  onClear,
  disabled,
}: {
  onClear?: () => void;
  disabled?: boolean;
}) {
  const [status, setStatus] = useState<PipelineStatus | null>(null);
  const [clearing, setClearing] = useState(false);
  const [lastPing, setLastPing] = useState<string>("");

  const refresh = useCallback(async () => {
    const d = await fetch("/api/config/status").then((r) => r.json());
    setStatus(d);
    setLastPing(new Date().toLocaleTimeString());
  }, []);

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 4000);
    return () => clearInterval(id);
  }, [refresh]);

  const clearAll = async () => {
    if (clearing || disabled) return;
    if (!confirm("Clear all conversation data (local + Supabase)?")) return;
    setClearing(true);
    try {
      await fetch("/api/data/clear", { method: "POST" });
      onClear?.();
    } finally {
      setClearing(false);
      refresh();
    }
  };

  const ready = status?.realtime;

  return (
    <div className="panel">
      <div className="panel-head">
        <span className="panel-title">
          <span className="material-symbols-outlined">bolt</span>
          Live pipeline
        </span>
        <button type="button" className="btn" onClick={clearAll} disabled={clearing || disabled}>
          <span className="material-symbols-outlined">delete_sweep</span>
          Clear all
        </button>
      </div>

      <div className="p-3 space-y-2">
        <div className="flex items-center gap-2">
          <span className={`led ${ready ? "bg-success text-success" : "bg-error text-error"}`} />
          <span className="text-[12px]">{ready ? "Real-time ready" : "Missing configuration"}</span>
          <span className="text-[10px] text-on-surface-faint mono ml-auto">{lastPing}</span>
        </div>

        <div className="space-y-1.5 text-[12px]">
          <div className="flex justify-between">
            <span className="text-on-surface-muted">OpenAI embed</span>
            <span className={status?.openai ? "text-success" : "text-error"}>
              {status?.openai ? status.embeddingModel : "OPENAI_API_KEY missing"}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-on-surface-muted">Supabase pgvector</span>
            <span className={status?.supabase ? "text-success" : "text-error"}>
              {status?.supabase
                ? `${status.vectorStore?.cloudCount ?? 0} vectors`
                : "SUPABASE_URL missing"}
            </span>
          </div>
        </div>

        <p className="text-[11px] text-on-surface-faint border-t border-surface-border-subtle pt-2">
          Each PM panel message → GPT embed → cluster → Supabase. Dashboard refreshes every 4s.
        </p>

        {!status?.openai && (
          <p className="text-[11px] text-warning border border-surface-border-subtle p-2">
            Add <span className="mono">OPENAI_API_KEY</span> to .env.local and restart dev server.
          </p>
        )}
      </div>
    </div>
  );
}
