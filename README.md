# Dashboard

Next.js 16 (App Router, React 19.2, Tailwind 4, shadcn/ui) front-end for the Adsist demo. Landing shows baseline KPIs + canonical charts from the mock rollup CSVs. `/explore` is the AI-chart feed populated live by the watsonx Orchestrate `adsist_agent`.

## Run

```bash
# From repo root:
# 1. Make sure ../data/sample_1day/ exists (raw Adsist CSVs).
# 2. Build rollups + fan them out to the tool package + dashboard/public:
node scripts/seed.mjs

cd dashboard
cp env.local.example .env.local    # fill WXO_INSTANCE_URL, WXO_API_KEY, WXO_AGENT_ID
bun install                        # already done by scaffold; rerun on clean clone
bun dev                            # http://localhost:3000
```

## Endpoints

- `GET /api/mock/adsist` — exposures + taps + sites + daily summary, served as JSON.
- `POST /api/chat` — streams Orchestrate `POST /v1/orchestrate/runs/stream`. `WXO_API_KEY` never leaves the server.

## Scripts

| Command         | What it does                                   |
| --------------- | ---------------------------------------------- |
| `bun dev`       | Dev server (Turbopack, default in Next 16)     |
| `bun run build` | Production build                               |
| `bun start`     | Serve the production build                     |
| `bun run lint`  | ESLint via `eslint-config-next`                |
| `bun run seed`  | Alias for `node ../scripts/seed.mjs` (re-copy) |
