export interface ScrapedPage {
  markdown: string;
  html?: string;
  links: string[];
  metadata: Record<string, unknown>;
  url?: string;
  error?: string | null;
}

interface WorkerResponse<T> {
  success?: boolean;
  data?: T;
  error?: string;
}

export async function scrapeUrl(url: string): Promise<ScrapedPage> {
  const workerUrl = process.env.CRAWL_WORKER_URL?.replace(/\/+$/, "");
  if (!workerUrl) {
    throw new Error("CRAWL_WORKER_URL is not configured. Run the FastAPI worker or paste raw text instead.");
  }

  const response = await fetch(`${workerUrl}/scrape`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(process.env.CRAWL_WORKER_SECRET
        ? { "x-crawl-worker-secret": process.env.CRAWL_WORKER_SECRET }
        : {}),
    },
    body: JSON.stringify({
      url,
      options: { waitFor: 2000, scanFullPage: true, maxScrollSteps: 8 },
    }),
    cache: "no-store",
  });

  const json = (await response.json().catch(() => ({}))) as WorkerResponse<ScrapedPage>;
  if (!response.ok || !json.success || !json.data) {
    throw new Error(json.error || `Crawl worker failed (${response.status})`);
  }

  return json.data;
}
