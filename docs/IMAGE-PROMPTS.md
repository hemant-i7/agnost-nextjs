# Sentiment OS — Hand-drawn architecture diagram prompts

Save generated images as:
- `docs/architecture-v1-pipeline.png`
- `docs/architecture-v2-scale-algorithms.png`

**Tool:** Ideogram 2.0 (best for legible hand text) · **Aspect:** 16:9 landscape · **Quality:** max  
**Style:** Neat architect handwriting on white paper — NOT childish scribble, NOT corporate flat vector

---

## IMAGE 1 — Full V1 pipeline (ultra-detailed)

**Filename:** `architecture-v1-pipeline.png`

### PROMPT (copy everything below)

```
Ultra-detailed neat hand-drawn system architecture diagram, clean white paper background #FAFAF8 with subtle paper grain, professional senior software architect sketchbook style, legible engineer print-handwriting mixed with clean block caps for headers, fine black Uni-ball 0.5mm pen outlines with slight organic wobble, soft colored pencil and highlighter washes, ruler-guided straight boxes with hand-drawn imperfection, Miro-neat or Excalidraw-polished aesthetic, information-dense technical poster, every label spelled correctly and readable, NO messy kindergarten scribble, NO cartoon characters, NO dark background, NO 3D isometric servers, NO generic AWS icon soup, NO corporate flat infographic, NO illegible gibberish text.

TOP BANNER — neat hand lettering, double underline:
"Sentiment OS (sentiment-os)"
Subtitle smaller neat writing: "Track A · Conversational AI Sentiment Analytics · V1 Real-Time Pipeline"

Draw SIX horizontal swim lanes separated by faint gray pencil rules. Lane labels in neat left margin vertical caps with colored pencil stripe:

━━━ LANE 1 · INGEST SOURCES ━━━
Background wash: soft indigo #EEF2FF

Box A neat rounded rectangle, small chat icon doodle:
"PM Test Panel"
Subtext neat: "Next.js client · manual sends · suggestion chips from live ingested clusters · shows last 20 turns from Supabase"

Box B neat rounded rectangle, lightning bolt doodle:
"Production Ingest Simulator (Auto-Feed)"
Subtext neat: "intervals: 15 sec · 30 sec · 1 min · fires POST /api/chat on tick · simulates Kafka consumer cadence"

Both boxes have neat blue ink arrows pointing down merging into central node:
"POST /api/chat"
Subtext: "body: userId · conversationId · turnIndex · message"
Small file path tag: "app/api/chat/route.ts"

━━━ LANE 2 · PREPROCESS GATE ━━━
Background wash: soft amber #FFFBEB

One wide box containing neat numbered list with checkmarks:
"① scrubPII()" — "regex redact email → [EMAIL] · phone → [PHONE] · card → [CARD]"
"② detectLanguage()" — "Latin-ratio heuristic · reject non-English HTTP 422 · not full CLD3"
"③ findDuplicateTurn()" — "SHA-256 hash · conversationId + normalized text · skip if duplicate within 1 hour"
Neat tag bottom-right: "lib/preprocess-turn.ts"
Small dashed arrow annotation: "production: moves to Flink/Kafka consumer"

━━━ LANE 3 · PER-TURN PROCESSING PIPELINE ━━━
Background wash: soft violet #F5F3FF

Five connected boxes in horizontal row, neat arrows between, circled numbers ①②③④⑤:

Box ① "Sentiment Analysis"
Inside neat list: "lexicon POS/NEG words · labels: positive negative neutral mixed · urgency flag · lib/sentiment.ts"

Box ② "Intent Classification"
Inside neat list: "rule-based · complaint · churn_risk · question · praise · support · general"

Box ③ "Embedding"
Inside neat list: "OpenAI text-embedding-3-small · 1536 dimensions · batch size 64 · lib/embeddings.ts"
Small cloud doodle labeled "OpenAI API"

Box ④ "Topic Clustering"
Inside neat list: "prototype cosine similarity · threshold ≥ 0.32 · else keyword fallback"
Below box draw 9 tiny colored dots in a row labeled:
"refund_churn · password_reset · billing · checkout_errors · feature_request · product_quality · security · support_success · onboarding · general"
Example neat note: "matched refund_churn at sim 0.84"

Box ⑤ "Agent Reply + Persist Prep"
Inside: "mockReply() support-style response · build EventRecord · lib/persist-turn.ts"

━━━ LANE 4 · DUAL STORAGE ━━━
Background wash: soft emerald #ECFDF5

Arrow from Lane 3 splits into TWO storage cylinders:

LEFT cylinder — gray pencil outline:
"Local JSON Fallback"
"path: data/events.json"
"max 5000 events · git-diffable · zero ops dev"

RIGHT cylinder — green pencil outline thicker:
"Supabase Postgres + pgvector"
Table name neat: "conversation_turns"
Columns listed neatly inside:
"event_id PK · conversation_id · user_id · agent_name · input · output · topic_cluster · intent · input_sentiment · input_sentiment_score · timestamp · embedding vector(1536) · created_at"
Indexes neat: "topic_cluster idx · timestamp desc idx · IVFFlat after 100+ rows"
RPC neat: "match_turns(query_embedding, match_count, filter_cluster)"
Tag: "supabase/schema.sql"

Between cylinders neat label: "dual-write every turn · analytics prefers Supabase if rows exist"

━━━ LANE 5 · ANALYTICS READ PATH (compute-on-read) ━━━
Background wash: soft mint #F0FDF4

Central box: "loadEventsForAnalytics()"
Subtext: "lib/load-events.ts · Supabase first else JSON · simulates Airflow batch via dashboard poll every 4 sec"

Three arrows down to three sticky-note style boxes:

Sticky 1 yellow: "clusterEvents()"
"rollups by topic · count · pct volume · avg sentiment · negative pct · sample inputs · lib/analytics-engine.ts"

Sticky 2 orange: "generateInsights()"
Example insight handwritten in quotes:
"18% of turns mention refunds or cancellation"
"4 turns · 75% negative/mixed"
Quote: "I want a refund for last month's charge"
"Recommended: Review retention playbook"
"rule-based NOT LLM · severity critical warning info"

Sticky 3 red tint: "detectClusterDrift()"
Formula box neat: "drift_score = 1 − cosine_sim(centroid_week_N, centroid_week_N−1)"
"embedding centroids if ≥3 turns else TF term centroids"
"warning ≥ 0.25 · critical ≥ 0.45 · needs ~2 weeks data"
Example: "checkout: unknown error → payment gateway timeout"

━━━ LANE 6 · PM SURFACES ━━━
Background wash: soft slate #F8FAFC

Two laptop/screen doodles:

Screen 1: "Command Center /"
Bullets: "live metrics · auto-feed panel · PM test chat · cluster table · drift alerts"

Screen 2: "PM Insights /insights"
Bullets: "actionable insights · severity filters · sentiment mix bars · cluster breakdown · prefetch cache"

API endpoints listed neat in margin:
"GET /api/analytics/insights · GET /api/analytics/drift · GET /api/analytics/logs · GET /api/config/status"

BOTTOM FOOTER — neat pencil italic:
"Design principle: Optimize for PM trust, not ML novelty"
"Requires: OPENAI_API_KEY + SUPABASE_URL + Supabase key"

Legend bottom-right small neat boxes:
Green dot = shipped · Yellow dot = simulated · Red X margin: "Pinecone rejected · Mongo rejected · k-means rejected"

Aspect ratio 16:9 landscape, ultra sharp legible handwriting, professional Agnost Track A submission quality.
```

### NEGATIVE PROMPT

```
messy scribble, illegible text, childish crayon, cartoon, anime, dark background, black background, neon cyberpunk, 3D servers, AWS icon soup, flat corporate infographic, lorem ipsum, gibberish words, smudged ink, chaotic overlapping, coffee stain, crumpled paper, low resolution, blurry
```

---

## IMAGE 2 — V1 vs production + full algorithm matrix (ultra-detailed)

**Filename:** `architecture-v2-scale-algorithms.png`

### PROMPT (copy everything below)

```
Ultra-detailed neat hand-drawn architecture comparison poster, clean white paper #FAFAF8, professional system design interview whiteboard quality, legible consistent engineer handwriting, fine black pen structure, colored pencil section fills emerald green indigo violet amber red, ruler-aligned two-column layout with gentle hand imperfection, dense technical content, every word readable and spelled correctly, NOT messy NOT childish NOT flat corporate NOT dark mode NOT 3D.

MAIN TITLE — neat hand lettering centered, thick underline:
"Sentiment OS — Architecture & Algorithm Decisions"
SUBTITLE neat: "Track A · V1 Shipped vs Production Target · Agnost Submission May 2026"

Vertical dashed pencil line divides page into LEFT 48% and RIGHT 48%.

═══════════════════════════════════
LEFT COLUMN — header bar hand-filled emerald green pencil:
"V1 SHIPPED · WEEKEND BUILD"
Small scale label: "0 → 10K turns/day"
═══════════════════════════════════

Stack of 12 neat boxes, each with green left border stripe, one concept per box clean handwriting:

Box 1 INGEST:
"Sync POST /api/chat · no Kafka queue"
"Auto-feed simulator = fake Kafka · 15s 30s 1min ticks"
"PM panel = manual webhook equivalent"

Box 2 PREPROCESS:
"lib/preprocess-turn.ts at API boundary"
"scrubPII regex · detectLanguage heuristic · dedup SHA-256 1h"
"Production upgrade: Flink + NER Presidio + CLD3 + bloom filter"

Box 3 STREAM:
"Inline Next.js API route = fake Flink/Spark"
"Same business logic · no distributed processor · app/api/chat/route.ts"

Box 4 EMBEDDINGS:
"OpenAI text-embedding-3-small · 1536-d"
"Batch 64 · prototypes cached in RAM after first call"
"Rejected: embedding-3-large · 5x cost marginal gain"

Box 5 CLUSTERING — green checkmark doodle:
"Prototype cosine vs 9 PM topic seeds"
"threshold similarity ≥ 0.32"
"Labels: refund_churn password_reset billing checkout_errors feature_request product_quality security support_success onboarding"
"Explainable: matched refund_churn at 0.84"
"NOT HDBSCAN in v1"

Box 6 FALLBACK:
"Keyword regex taxonomy · lib/analytics-engine.ts"
"Same cluster IDs when embed fails or no API key"

Box 7 DATABASE — green checkmark:
"Single Supabase Postgres + pgvector"
"Dual-write data/events.json dev fallback"
"Rejected: Pinecone separate vector DB · MongoDB · Redis-only"
"RPC match_turns · indexes topic_cluster timestamp"

Box 8 ANALYTICS READ:
"Compute-on-read · NOT Airflow scheduler"
"GET /api/analytics/insights polled every 4 seconds"
"clusterEvents + generateInsights + detectClusterDrift"

Box 9 INSIGHTS:
"Rule-based generateInsights · NOT LLM"
"headline + volume pct + severity + sample quote + recommended action"
"Example: 18% refunds · critical if pct≥15"

Box 10 DRIFT:
"drift = 1 − cos(centroid_week_N, centroid_week_N−1)"
"warn 0.25 · critical 0.45 · lib/drift.ts"

Box 11 UI:
"Next.js Command Center + /insights page"
"Not React + FastAPI"

Box 12 CUT:
"No auth · no multi-tenant · no Agnost SDK · Track B scope"

═══════════════════════════════════
RIGHT COLUMN — header bar hand-filled indigo pencil:
"PRODUCTION TARGET · MONTH 2"
Small scale label: "10K → 10M turns/day"
All boxes have dashed indigo borders (future/not shipped)
═══════════════════════════════════

Stack of 10 neat dashed boxes:

"Kafka / Inngest · agent webhook fan-in from Vercel AI Mastra OpenAI SDKs"
"Flink / Spark Streaming · dedup · NER PII scrub · CLD3 language · turn segmentation"
"E5-small local embed option · batch conversation summaries not full text"
"Airflow / Inngest cron · hourly daily cluster refresh"
"HDBSCAN density clustering · auto K · explicit noise outliers"
"BERTopic · c-TF-IDF auto labeling on top of HDBSCAN"
"Materialized table cluster_centroids · week_start · centroid vector · top_terms jsonb"
"LLM insight per cluster GPT-4 Claude · numeric guardrails no hallucinated pct"
"insights table Postgres + Redis dashboard cache"
"Slack webhook drift alert · Jira Linear ticket from insight · SSE analytics stream"

Large curved arrow from left column to right labeled neat: "scale path →"

═══════════════════════════════════
BOTTOM FULL-WIDTH — "ALGORITHM DECISION MATRIX"
Hand-drawn table with pencil grid lines, 6 columns neat headers:
"Algorithm · V1 Status · Production Role · PM Readable · Needs Training Data · Verdict"

Rows with green ✓ red ✗ orange 🔜 in margin:

Row 1: "Prototype cosine (9 seeds)" · "SHIPPED" · "real-time classify" · "yes explain sim" · "no" · "✓ v1 choice"
Row 2: "Keyword regex taxonomy" · "SHIPPED fallback" · "offline degrade" · "yes" · "no" · "✓ fallback"
Row 3: "k-Means embeddings" · "REJECTED" · "fixed K taxonomy" · "no Cluster 7" · "no but needs K" · "✗ opaque"
Row 4: "HDBSCAN" · "MONTH 2" · "discover unknown topics" · "needs relabel" · "no" · "🔜 discovery layer"
Row 5: "BERTopic" · "MONTH 2" · "auto labels on HDBSCAN" · "moderate" · "no" · "🔜 with eval harness"
Row 6: "LDA topic modeling" · "REJECTED" · "—" · "poor short text" · "—" · "✗"
Row 7: "text-embedding-3-large" · "REJECTED" · "—" · "—" · "—" · "✗ 5x cost"
Row 8: "Volume spike 2σ only" · "REJECTED alone" · "alerting" · "—" · "—" · "✗ false positives"
Row 9: "Weekly centroid drift" · "SHIPPED" · "sub-topic shift" · "yes terms shown" · "no" · "✓ differentiator"

Small comparison box neat handwriting — "Why HDBSCAN over k-Means":
"k-Means: must specify K · every point assigned · fails silently on new topics · assumes spherical clusters"
"HDBSCAN: auto cluster count · marks outliers · surfaces new topics · arbitrary cluster shapes · scales with UMAP pre-reduction"

BOTTOM RIGHT formula box hand-drawn border:
"drift_score = 1 − cosine_similarity(centroid_this_week, centroid_last_week)"

BOTTOM LEFT key:
Green ✓ = shipped in repo · Yellow = simulated · Orange 🔜 = month 2 · Red ✗ = rejected

FOOTER neat pencil: "Key principle: PM acts on 18% refunds + quote — not Cluster 7 silhouette 0.61"

White paper only, 16:9 landscape, maximum legibility, professional hand-drawn system design poster.
```

### NEGATIVE PROMPT

```
illegible scrawl, messy childish handwriting, crayon mess, cartoon, dark background, flat vector corporate, 3D isometric, unreadable gibberish, random wrong spelling, sloppy overlap, photorealistic, stock photo whiteboard, low res blurry
```

---

## After generating

1. Save files to `docs/` folder in repo  
2. They auto-render in `REASONING.md`  
3. If text is wrong in AI output → fix labels in **Excalidraw** (hand-drawn font) over the generated layout

## Ideogram settings

- Style: **Design / Typography** or **Realistic**  
- Magic Prompt: **Off** (keeps your exact labels)  
- Aspect: **16:9**  
- Run 2–3 variations, pick most legible
