# Sentiment OS

**sentiment-os** — cluster emerging topics from conversational AI agents and surface PM insights.

```bash
cp .env.example .env.local   # OPENAI_API_KEY + Supabase vars
# run supabase/schema.sql in Supabase SQL Editor
npm install && npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

- **Command Center** — live metrics, auto-feed, PM test chat, cluster table, drift alerts
- **PM Insights** (`/insights`) — actionable insights, severity filters, sentiment mix
- **Cluster drift** — week-over-week cosine distance on topic centroids

Architecture diagrams and decision rationale: [REASONING.md](./REASONING.md)

## API

| Route | Purpose |
|-------|---------|
| `POST /api/chat` | Ingest a turn → sentiment / intent / cluster |
| `GET /api/analytics/insights` | Clusters, PM insights, drift |
| `GET /api/analytics/drift` | Drift alerts only |
| `GET /api/analytics/logs` | Paginated turn log |
| `GET /api/config/status` | Pipeline readiness |
