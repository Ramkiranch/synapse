# Synapse — Multi-agent Summarizer

Two-page web app that takes text or a URL, runs it through a 6-agent
summarization pipeline (Ingestor → Extractor → Summarizer → Fact-checker →
Tone Auditor → Editor), then evaluates the result on six metrics
(Faithfulness, Conciseness, Completeness, Tone, Readability, Hallucination).
All agent calls go to Claude via the official Anthropic Python SDK with
prompt caching across the run.

Built from the [`Synapse` Claude Design](https://api.anthropic.com/v1/design/h/O2W7o_0eD2FSErvcaysSDg)
prototype. The plan is at `~/.claude/plans/fetch-this-design-file-adaptive-gosling.md`.

```
synapse/
├── apps/
│   ├── api/          FastAPI + SQLAlchemy + Anthropic SDK
│   └── web/          Next.js 15 (App Router) + Tailwind
├── .env.example
└── .gitignore
```

## Stack

- **Backend** — FastAPI, SQLAlchemy 2.0 (async), SQLite by default (Postgres-ready),
  Anthropic SDK 0.97 with the **Bedrock** transport (`AsyncAnthropicBedrock`) +
  boto3, sse-starlette, WeasyPrint for PDF.
- **LLM** — Claude on **Amazon Bedrock**. Default region `us-east-1`. Cross-region
  inference profiles for Claude Sonnet 4.5 (agents) and Haiku 4.5 (evaluators).
- **Frontend** — Next.js 15, React 19, Tailwind CSS 3, lucide-react icons.
  Inter Tight + Newsreader + JetBrains Mono via `next/font`.
- **Streaming** — Server-Sent Events. The pipeline + evaluators emit typed events
  consumed by the browser via `EventSource`.

## Run with Docker (recommended)

### Prerequisites — AWS Bedrock access

Synapse calls Claude via **Amazon Bedrock**, not the direct Anthropic API.
Before you start the stack:

1. **AWS credentials.** If you don't already have them, install the AWS CLI
   and run one of:

   ```sh
   aws configure              # static IAM access key + secret
   aws configure sso          # corporate / SSO accounts
   ```

   Either creates `~/.aws/credentials` (or `~/.aws/config`). The compose file
   bind-mounts `~/.aws:/root/.aws:ro` into the api container.

2. **Bedrock model access.** Open the
   [Bedrock console → Model access](https://us-east-1.console.aws.amazon.com/bedrock/home?region=us-east-1#/modelaccess)
   in your target region and request access to:
   - `anthropic.claude-sonnet-4-5-20250929-v1:0` (agents)
   - `anthropic.claude-haiku-4-5-20251001-v1:0` (evaluators)

   Cross-region inference profiles (`us.anthropic.*`) work out of the box once
   the underlying models are enabled.

### Boot

```sh
cp .env.example .env             # set AWS_PROFILE / AWS_REGION
docker compose up                # add -d to detach
```

Open <http://localhost:3000>.

What you get:

- **`api`** — FastAPI on `localhost:8000` (override with `API_HOST_PORT`).
  WeasyPrint system libs (pango/cairo) baked in. AWS profile mounted from
  `~/.aws` (read-only).
- **`web`** — Next.js standalone server on `localhost:3000` (override with
  `WEB_HOST_PORT`). Reverse-proxies `/api/*` to the api container.
- **`api-data`** named volume — persists the SQLite DB so runs survive
  `docker compose down`.

If port 8000 is already taken on your host (common with SSH tunnels):

```sh
API_HOST_PORT=8001 docker compose up
```

### Static keys instead of a profile

If you'd rather not mount `~/.aws` (e.g. running on CI), set keys directly
in `.env`:

```
AWS_ACCESS_KEY_ID=AKIA...
AWS_SECRET_ACCESS_KEY=...
AWS_SESSION_TOKEN=...   # only for temporary creds
```

Env vars take precedence over the mounted profile (boto3 default chain).
You can still keep the volume mount; it just won't be consulted.

### Postgres instead of SQLite

Uncomment the `db` service in `docker-compose.yml` and set
`DATABASE_URL=postgresql+asyncpg://synapse:synapse@db:5432/synapse` in `.env`.

## Run locally without Docker

### Prerequisites

- Python 3.11+
- Node 18+ and pnpm 9+
- An Anthropic API key

### One-time

```sh
# 1. API
cd apps/api
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt

# 2. Web
cd ../web
pnpm install

# 3. Env
cd ../..
cp .env.example .env
# edit .env and set ANTHROPIC_API_KEY
```

WeasyPrint (PDF export) needs `pango` + `cairo`. On macOS:

```sh
brew install pango cairo libffi
```

If those are missing, the rest of the app works fine — the `/api/runs/{id}/pdf`
route returns a 503 explaining the missing dependency.

### Run dev servers

In two terminals:

```sh
# Terminal 1 — API
cd apps/api
PYTHONPATH=src .venv/bin/python -m uvicorn synapse_api.main:app --reload --port 8000

# Terminal 2 — web
cd apps/web
pnpm dev
```

Open <http://localhost:3000>.

The Next.js dev server proxies `/api/*` to FastAPI via a rewrite (configured in
`apps/web/next.config.mjs`).

## Architecture

```
┌──────────────────┐       SSE stream         ┌─────────────────────┐
│  Next.js (web)   │ ───────────────────────► │  FastAPI (api)      │
│  App Router      │                          │                     │
│  Tailwind        │ ◄─── agent.* events ──── │  /api/runs          │
│  shadcn-style    │                          │  /api/runs/{id}/... │
│  components      │                          └─────────┬───────────┘
└──────────────────┘                                    │
                                              ┌─────────▼───────────┐
                                              │ SQLite / Postgres   │
                                              └─────────────────────┘
                                                        │
                                              ┌─────────▼───────────┐
                                              │ Amazon Bedrock      │
                                              │ Sonnet 4.5 (agents) │
                                              │ Haiku  4.5 (evals)  │
                                              └─────────────────────┘
```

### Agent pipeline

| # | Agent          | Job                                                    |
|---|----------------|--------------------------------------------------------|
| 1 | Ingestor       | Deterministic chunking of source into numbered spans   |
| 2 | Extractor      | Entities + intents + atomic claims (structured output) |
| 3 | Summarizer     | Streaming summary at target length / style / audience  |
| 4 | Fact-checker   | Per-sentence verification against source spans         |
| 5 | Tone Auditor   | Sentiment + register match scoring                     |
| 6 | Editor         | Reconciles draft + fact + tone, emits final summary    |

Each agent emits `agent.start` / `agent.status` / `agent.done` events through
an in-process `asyncio.Queue` per run; the SSE endpoint forwards them to the
browser. The Summarizer additionally emits `summary.append` events so the
right-hand panel fills sentence by sentence.

### Prompt caching

Every agent call passes top-level `cache_control={"type": "ephemeral"}`. The
source text + system prompt form the largest stable prefix, so the cache hits
on agents 2 through 6 in a typical run.

### Evaluators

Six independent `messages.parse(MetricJudgeOutput)` calls run concurrently
after the pipeline completes. Each emits `eval.metric` events; an `eval.done`
event with the overall score closes the stream.

## Persistence

SQLite by default at `apps/api/synapse.db`. Tables:

- `runs` — id, status, input, settings, summary, subject, sentiment, score
- `agent_traces` — per-agent output blob + duration
- `claims` — final summary sentences with confidence + source spans
- `source_spans` — extracted spans (with `used` flag)
- `eval_results` — one row per metric

To use Postgres instead, set `DATABASE_URL` to
`postgresql+asyncpg://user:pass@host:5432/dbname` in `.env`.

## API

| Method | Path                              | Notes                          |
|--------|-----------------------------------|--------------------------------|
| POST   | `/api/runs`                       | Start a run (text or url)      |
| GET    | `/api/runs`                       | List recent runs               |
| GET    | `/api/runs/{id}`                  | Full run + spans + claims      |
| GET    | `/api/runs/{id}/eval`             | Eval scores                    |
| POST   | `/api/runs/{id}/eval`             | Re-evaluate a completed run    |
| GET    | `/api/runs/{id}/stream`           | SSE event stream               |
| GET    | `/api/runs/{id}/pdf`              | Download summary as PDF        |
| GET    | `/api/agents`                     | Static UI metadata             |
| GET    | `/api/sample`                     | Sample call transcript         |

## Tests

```sh
cd apps/api
.venv/bin/python -m pytest
```

The pipeline test mocks the Anthropic client and verifies that all 6 agents
emit `start` then `done` events in pipeline order, that the Summarizer
streams into `summary.append` events, that `run.done` is terminal, and that
the persisted DB row contains a summary, claims, and source spans.

## Out of scope for v1

- Audio transcription (Whisper) and PDF/DOCX parsing — UI tabs are visible
  but disabled with a "Coming soon" panel.
- Auth — the API is open; deploy behind a reverse proxy or front it with auth.
- Compaction for sources > 100k chars — the URL fetcher truncates, plain text
  is bounded at the schema level.
