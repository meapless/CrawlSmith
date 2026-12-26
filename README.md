# CrawlSmith

CrawlSmith turns web pages into organised records and removes repeats.

Give it a public web address, some pasted text or a link to an image. An AI model, GLM 5.1, reads it and fills in the fields you chose, like the company, salary and skills in a job post. The result is saved as JSON in a Supabase database, and each person sees only their own records.

It is a demo, and there is no hosted version at the moment. You can run it on your own computer with the steps below.

## What it can read

- **Job posts:** title, company, location, salary, skills, deadline and more.
- **Product pages:** name, brand, price, availability and specifications.
- **Anything else:** describe the fields you want and paste the content.

## How it works

```mermaid
flowchart LR
  A["Web address"] --> B["Crawler (Crawl4AI)"]
  B --> E["GLM fills in the fields"]
  C["Pasted text"] --> E
  D["Image link"] --> E
  E --> F{"Saved before?"}
  F -- "No" --> G["Save the record"]
  F -- "Yes" --> H["Point to the first one"]
```

The model is told to use only what the source says, leave missing details empty, and give each record a confidence score.

To spot repeats, CrawlSmith makes a fingerprint from the type of record, its source address and its main name or title.

## Built with

- Next.js 16, React 19 and TypeScript
- Supabase for sign-in and the PostgreSQL database, with row level security
- GLM 5.1 for text and GLM-4V for images
- Python, FastAPI and Crawl4AI for the crawler

## Run it

You need Node.js, Python, a Supabase project and a GLM API key.

1. Install the packages and make your settings file.

   ```bash
   npm install
   cp .env.example .env.local
   ```

2. Fill in `.env.local` with your Supabase address and public key, your GLM key, and any long random text for `CRAWL_WORKER_SECRET`.

3. In Supabase, open the SQL editor and run `supabase/schema.sql`. Turn on email sign-in.

4. Start the website, then open http://localhost:3000.

   ```bash
   npm run dev
   ```

That is enough for pasted text and images. To read web addresses, start the crawler in a second terminal. These commands are for Windows PowerShell:

```powershell
cd pipeline
python -m venv venv
.\venv\Scripts\python.exe -m pip install -r requirements.txt
$env:PYTHONUTF8='1'
.\venv\Scripts\crawl4ai-setup.exe
.\venv\Scripts\python.exe -m uvicorn api:app --port 8000
```

The crawler reads its secret from the same `.env.local` file. `render.yaml` has the settings for hosting it on Render.

## Try it

1. Create an account, confirm your email if Supabase asks, and choose **Job Intel**.
2. Keep **Raw text sample** and select **Run ingestion**. The finished record appears beside the form.
3. Run the same sample again. The model reads it again, and the message says `duplicate` if it matches the saved record.

## Where things are

| Folder | What it holds |
|---|---|
| `app/` | Pages and API routes |
| `lib/` | GLM, crawler, database and duplicate checks |
| `pipeline/` | The Python crawler |
| `supabase/` | Database tables and access rules |

## Limits

- Some websites block crawlers or need you to sign in, so not every page works.
- Images need a public link. There is no upload yet.
- If the model words a title differently the second time, the repeat is saved as a new record.
- The crawler opens any address it is given. Block private network addresses before you put it online.
