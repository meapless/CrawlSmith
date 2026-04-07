import os
from typing import Any

from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel

from crawl4ai_worker import _crawl, _scrape


class CrawlRequest(BaseModel):
    url: str
    options: dict[str, Any] = {}


app = FastAPI(
    title="SchemaFlow Crawl4AI Worker",
    description="HTTP wrapper for the browser crawler used by the GLM ingestion demo.",
    version="0.1.0",
)


def require_secret(x_crawl_worker_secret: str | None) -> None:
    expected = os.getenv("CRAWL_WORKER_SECRET")
    if expected and x_crawl_worker_secret != expected:
        raise HTTPException(status_code=401, detail="Unauthorized")


@app.get("/health")
async def health() -> dict[str, bool]:
    return {"ok": True}


@app.post("/scrape")
async def scrape(
    request: CrawlRequest,
    x_crawl_worker_secret: str | None = Header(default=None),
) -> dict[str, Any]:
    require_secret(x_crawl_worker_secret)
    return await _scrape(request.model_dump())


@app.post("/crawl")
async def crawl(
    request: CrawlRequest,
    x_crawl_worker_secret: str | None = Header(default=None),
) -> dict[str, Any]:
    require_secret(x_crawl_worker_secret)
    return await _crawl(request.model_dump())
