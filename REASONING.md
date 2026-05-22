# REASONING.md

**Track A — Sentiment OS** · Agnost first engineering hire · May 2026

PMs need *"What % ask for refunds — and why?"* and *"Is checkout failure language shifting?"* This repo ingests agent turns, clusters topics, scores sentiment, and surfaces **actionable insights** + **week-over-week drift**.

---

## Architecture — V1 real-time pipeline

![Sentiment OS V1 Real-Time Pipeline](./public/architecture-v1-pipeline.png)

- **Ingest:** `POST /api/chat` from PM test panel + auto-feed (15s / 30s / 1m). Body: `userId`, `conversationId`, `turnIndex`, `message`.
- **Preprocess** (`lib/preprocess-turn.ts`): `scrubPII()` → `detectLanguage()` (422 if non-English) → `findDuplicateTurn()` (SHA-256, 1h window).
- **Per turn (~200–800ms):** lexicon sentiment → rule-based intent → OpenAI `text-embedding-3-small` (1536-d) → prototype cosine (≥0.32) → keyword fallback → `mockReply()` + persist.
- **Storage:** dual-write to Supabase `conversation_turns` + `data/events.json`. Analytics prefers Supabase when rows exist.
- **Read path:** `loadEventsForAnalytics()` → `clusterEvents()` · `generateInsights()` · `detectClusterDrift()` via `GET /api/analytics/insights` (polled ~4s).
- **UI:** Command Center `/` + PM Insights `/insights`.
- **Differentiator:** `drift = 1 − cos(centroid_week_N, centroid_week_N−1)` — surfaces *topic change*, not just volume spikes.

**Rejected:** Pinecone · MongoDB · k-means · Agnost SDK (Track B scope).

---

## Architecture — decisions

![Sentiment OS Architecture & Algorithm Decisions](./public/architecture-decisions.png)

---

## Database

**Choice:** Supabase **Postgres + pgvector** — one table `conversation_turns`, RPC `match_turns()`. Dual-write to `data/events.json` for local dev fallback.

| Option | Verdict |
|--------|---------|
| Postgres + pgvector | ✅ Vectors + SQL aggregations in one DB |
| JSON fallback | ✅ Git-diffable local path |
| Pinecone / Weaviate | ❌ Extra vendor + sync layer |
| MongoDB | ❌ Weaker time-window aggregations |
| Redis-only | ❌ Not durable; no ad-hoc PM queries |

---

## Clustering

**Choice:** **Prototype cosine** — embed message, match 9 PM topic seeds. Threshold ≥0.32; keyword fallback if embed fails. Same cluster IDs either path.

**Topics:** `refund_churn` · `password_reset` · `billing` · `feature_request` · `checkout_errors` · `product_quality` · `security` · `support_success` · `onboarding` (+ `general` keyword fallback)

| Option | Verdict |
|--------|---------|
| Prototype cosine | ✅ PM-readable · explainable ("matched refund_churn at 0.84") · no training data |
| Keyword taxonomy | ✅ Offline fallback · `lib/analytics-engine.ts` |
| k-means | ❌ Opaque "Cluster 7" · must pick K |
| HDBSCAN | 🔜 Month 2 — discover unknown topics |
| LDA / BERTopic | ❌ Poor labels on short support text |
| embedding-3-large | ❌ ~5× cost, marginal gain on 1–2 sentences |

**Insights:** rule-based `generateInsights()` — headline + volume % + severity + sample quote + recommended action. Not LLM — auditable, no hallucinated percentages.

---

## SDK

**Choice:** **No external observability SDK** — Track A *is* the analytics layer Agnost would sit on top of.

| Option | Verdict |
|--------|---------|
| Build ingest + analytics in-repo | ✅ Proves PM insight loop end-to-end |
| Agnost SDK (Track B) | ❌ Agent onboarding, not clustering engine |
| Vercel AI / Mastra hooks | 🔜 Month 2 — `onTurnComplete` webhook |

---

## APIs

| Route | Purpose |
|-------|---------|
| `POST /api/chat` | Ingest → preprocess → analyze → persist |
| `GET /api/analytics/insights` | Clusters, PM insights, drift |
| `GET /api/analytics/drift` | Drift alerts only |
| `GET /api/analytics/logs` | Paginated turn log |
| `GET /api/config/status` | Pipeline readiness |

**Run:** `cp .env.example .env.local` → set `OPENAI_API_KEY` + Supabase vars → run `supabase/schema.sql` → `npm install && npm run dev`

---

## With a month instead of a weekend

1. **Kafka/Inngest** — async fan-in from agent webhooks
2. **Flink stream stage** — NER PII, CLD3 language, bloom dedup
3. **HDBSCAN + BERTopic** — discover unknown clusters; PM approval before surfacing
4. **Materialized centroids + insights table** — replace compute-on-read
5. **Eval harness** — 200 labeled conversations; cluster purity + insight precision
6. **LLM headlines** — template + numeric guardrails; A/B vs rule-based
7. **Slack drift alerts** + agent SDK hook (Track B overlap)

---

**Principle:** PM trust > ML novelty. A PM acts on *"18% refunds"* with a quote — not *"Cluster 7, silhouette 0.61"*.
