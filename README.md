# SchemaFlow

SchemaFlow is a public GLM 5.1 demo for turning messy web content into structured records.

It crawls public URLs with Crawl4AI, accepts raw text or image URLs, asks GLM to normalize the content into a selected schema, deduplicates the result, and stores the output as user-scoped JSONB records in Supabase.

The built-in workflows are intentionally not events-focused:

- **Job Intel**: extract structured hiring intelligence from job posts and careers pages.
- **Product Monitor**: extract product, price, availability, and specification data from product pages.
- **Custom Schema**: paste your own JSON shape or field list and let GLM extract into that structure.

This repo is the generic public demo. Hapnin, my private events discovery app, is a production case study powered by the same ingestion pattern.

## Demo Claim

SchemaFlow can ingest any public URL that Crawl4AI can access, then use GLM to turn the messy page into useful structured records for a selected schema.

It does **not** claim to scrape every website on the internet. Some sites block automation, require login, hide data behind client-side flows, or need custom crawler settings. For reliable demos, use the built-in sample text first, then try curated public URLs, then arbitrary URLs.

## Why GLM 5.1

GLM is used as the reasoning and normalization layer:

- It decides whether the content is relevant to the selected schema.
- It extracts only facts supported by the source.
- It converts messy markdown, pasted text, and image-derived context into strict JSON.
- It fills nulls/empty arrays instead of hallucinating missing fields.
- It adds a confidence score so downstream systems can triage weak records.
- It supports custom schema prompts, so the pipeline can be adapted without database migrations.

The core workflow is:

```text
messy web page / raw text / image URL
-> Crawl4AI or GLM vision
-> GLM 5.1 structured extraction
-> duplicate fingerprint
-> Supabase JSONB record store
-> dashboard / API output
```

## Architecture

```mermaid
flowchart LR
  A["User dashboard on Vercel"] --> B["Next.js API routes"]
  B --> C{"Input type"}
  C --> D["Public URL"]
  C --> E["Raw text"]
  C --> F["Image URL"]
  D --> G["FastAPI Crawl4AI worker"]
  G --> H["Markdown, links, metadata"]
  E --> I["GLM 5.1 extraction"]
  H --> I
  F --> J["GLM vision extraction"]
  J --> I
  I --> K["Fingerprint dedupe"]
  K --> L["Supabase Postgres JSONB"]
  L --> M["Runs and records dashboard"]
```

## Tech Stack

- Next.js 16 and React 19
- Supabase Auth, Postgres, JSONB, and Row Level Security
- GLM 5.1 through an OpenAI-compatible SDK
- GLM vision model for image URL extraction
- Crawl4AI behind a FastAPI worker
- Vercel for the web app
- Render/Railway/Fly.io/VPS for the Python crawler worker

## Repo Structure

```text
app/                  Next.js app routes, dashboard, and API routes
lib/                  GLM, Crawl4AI client, Supabase, and ingestion logic
pipeline/             FastAPI Crawl4AI worker for URL scraping
supabase/schema.sql   Demo Supabase schema, indexes, RLS policies, seed templates
render.yaml           Render Blueprint for the crawler worker
```

## Local Setup

Install dependencies:

```bash
npm install
```

Create your environment file:

```bash
cp .env.example .env.local
```

Fill in:

```env
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
GLM_API_KEY=...
GLM_BASE_URL=https://api.z.ai/api/coding/paas/v4
GLM_MODEL=glm-5.1
GLM_VISION_MODEL=glm-4v-plus
CRAWL_WORKER_URL=http://localhost:8000
CRAWL_WORKER_SECRET=local-dev-secret
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

Set up the Supabase schema:

1. Create a new Supabase project for this demo.
2. Open the SQL editor.
3. Run `supabase/schema.sql`.
4. Enable email/password Auth or create a demo user in the Supabase dashboard.

Start the Crawl4AI worker:

```powershell
cd pipeline
python -m venv venv
.\venv\Scripts\python.exe -m pip install -r requirements.txt
$env:PYTHONUTF8='1'
$env:PYTHONIOENCODING='utf-8'
.\venv\Scripts\crawl4ai-setup.exe
$env:CRAWL_WORKER_SECRET='local-dev-secret'
.\venv\Scripts\python.exe -m uvicorn api:app --reload --port 8000
```

In another terminal, start the Next.js app:

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

## Demo Script

Start with the reliable path:

1. Sign up or log in.
2. Select **Job Intel**.
3. Keep input mode as **Raw text sample**.
4. Click **Run ingestion**.
5. Show the extracted JSON record.
6. Re-run the same sample and show duplicate detection.

Then show URL ingestion:

1. Switch input mode to **Public URL via Crawl4AI**.
2. Paste a public careers page or product page.
3. Run ingestion.
4. Show the crawl stage, GLM output, token count, and stored JSON.

Then show custom schema:

1. Select **Custom Schema**.
2. Paste arbitrary text.
3. Add a small field guide such as:

```json
{
  "organization": "string",
  "program_name": "string",
  "deadline": "string or null",
  "eligibility": "string[]",
  "confidence": "number"
}
```

4. Run ingestion and inspect the JSON.

## Vercel Deployment

Deploy this folder as a Vercel project.

If this folder lives inside a larger monorepo, set the Vercel project root directory to:

```text
schemaflow
```

Set these Vercel environment variables:

```env
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
GLM_API_KEY=...
GLM_BASE_URL=https://api.z.ai/api/coding/paas/v4
GLM_MODEL=glm-5.1
GLM_VISION_MODEL=glm-4v-plus
CRAWL_WORKER_URL=https://your-schemaflow-crawl-worker.onrender.com
CRAWL_WORKER_SECRET=...
NEXT_PUBLIC_APP_URL=https://your-schemaflow-demo.vercel.app
```

The Vercel app should point to a separate demo Supabase project, not a private production app database.

## Render Worker Deployment

`render.yaml` describes the Python crawler worker.

If deploying only this folder as its own repo:

1. Create a new Render Blueprint from the repo.
2. Render should detect `render.yaml`.
3. Set `CRAWL_WORKER_SECRET`.
4. Wait for the build to run `pip install -r requirements.txt && crawl4ai-setup`.
5. Confirm health:

```text
https://your-schemaflow-crawl-worker.onrender.com/health
```

Expected response:

```json
{ "ok": true }
```

If creating a Render Web Service manually:

```text
Root directory: pipeline
Build command: pip install -r requirements.txt && crawl4ai-setup
Start command: uvicorn api:app --host 0.0.0.0 --port $PORT
```

## API Routes

- `POST /api/ingest/text`: normalize pasted text into the selected schema.
- `POST /api/ingest/url`: scrape a public URL, then normalize into the selected schema.
- `POST /api/ingest/image`: ask GLM vision to extract from an image URL.
- `GET /api/runs`: list the signed-in user's ingestion runs.
- `GET /api/records`: list the signed-in user's extracted records.

## Data Model

Records are stored generically:

```text
extracted_records.record_json jsonb
```

That keeps the public demo flexible. Adding a new workflow does not require a new table; you add a new schema template and prompt guide.

RLS policies isolate each signed-in user's runs and records by `user_id`.

## Known Limitations

- URL mode only works on public pages the crawler can access.
- Some sites block browser automation or require login.
- Product pages with heavy client-side rendering may need longer wait settings.
- Image mode currently accepts image URLs; file uploads can be added through Supabase Storage.
- Deduplication uses a deterministic fingerprint in this demo. A production system can add GLM semantic duplicate review for ambiguous records.

## Production Case Study: Hapnin

Hapnin is a private events discovery app that uses this same pattern in a domain-specific way:

```text
public event pages and posters
-> Crawl4AI / GLM vision
-> GLM event normalization
-> duplicate detection
-> Supabase
-> live consumer discovery app
```

SchemaFlow is the public, reusable version of that architecture. It shows how GLM can power ingestion systems for jobs, products, grants, real estate, directories, research pages, and other messy web-to-schema workflows.
