import asyncio
import contextlib
import json
import os
import sys
from pathlib import Path
from typing import Any
from urllib.parse import urljoin, urlparse

from dotenv import load_dotenv


ROOT_DIR = Path(__file__).resolve().parents[1]
load_dotenv(ROOT_DIR / ".env.local")


def _json_error(message: str) -> None:
    print(json.dumps({"success": False, "error": message}))


def _get_markdown(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, str):
        # Crawl4AI returns a str subclass that FastAPI would send as {}.
        return str(value)
    for attr in ("fit_markdown", "raw_markdown", "markdown"):
        attr_value = getattr(value, attr, None)
        if isinstance(attr_value, str) and attr_value:
            return attr_value
    return str(value)


def _collect_links(value: Any, base_url: str | None = None) -> list[str]:
    links: list[str] = []
    if not isinstance(value, dict):
        return links

    for group in ("internal", "external"):
        items = value.get(group)
        if not isinstance(items, list):
            continue
        for item in items:
            if isinstance(item, str):
                href = item
            elif isinstance(item, dict):
                href = item.get("href") or item.get("url")
            else:
                href = None
            if isinstance(href, str) and href:
                links.append(urljoin(base_url, href) if base_url else href)

    return list(dict.fromkeys(links))


def _first_image(media: Any, base_url: str | None = None) -> str | None:
    if not isinstance(media, dict):
        return None
    images = media.get("images")
    if not isinstance(images, list):
        return None
    for image in images:
        if isinstance(image, dict):
            src = image.get("src") or image.get("url")
            if isinstance(src, str) and src:
                return urljoin(base_url, src) if base_url else src
    return None


def _serialize_result(result: Any) -> dict[str, Any]:
    url = getattr(result, "url", None)
    metadata = getattr(result, "metadata", None)
    if not isinstance(metadata, dict):
        metadata = {}

    image_url = _first_image(getattr(result, "media", None), url)
    if image_url and "ogImage" not in metadata:
        metadata["ogImage"] = image_url

    return {
        "success": bool(getattr(result, "success", False)),
        "markdown": _get_markdown(getattr(result, "markdown", "")),
        "html": getattr(result, "cleaned_html", None) or getattr(result, "html", None),
        "links": _collect_links(getattr(result, "links", None), url),
        "metadata": metadata,
        "url": url,
        "statusCode": getattr(result, "status_code", None),
        "error": getattr(result, "error_message", None),
    }


def _same_host(url: str, candidate: str) -> bool:
    try:
        return urlparse(url).netloc == urlparse(candidate).netloc
    except Exception:
        return False


def _allowed_url(root_url: str, candidate: str, options: dict[str, Any]) -> bool:
    include_paths = [str(item) for item in options.get("includePaths") or []]
    exclude_paths = [str(item) for item in options.get("excludePaths") or []]

    if not candidate.startswith("http"):
        return False
    if exclude_paths and any(pattern in candidate for pattern in exclude_paths):
        return False
    if include_paths and not any(pattern in candidate for pattern in include_paths):
        return False
    return _same_host(root_url, candidate)


def _build_configs(options: dict[str, Any]):
    from crawl4ai.async_configs import BrowserConfig, CacheMode, CrawlerRunConfig

    wait_ms = int(options.get("waitFor") or 0)
    timeout_ms = int(options.get("timeout") or 60000)
    scan_full_page = bool(options.get("scanFullPage", True))
    max_scroll_steps = int(options.get("maxScrollSteps") or 8)
    force_refresh = bool(options.get("forceRefresh", False))

    browser_config = BrowserConfig(
        headless=True,
        java_script_enabled=True,
        verbose=bool(os.getenv("CRAWL4AI_VERBOSE")),
    )
    run_config = CrawlerRunConfig(
        cache_mode=CacheMode.BYPASS if force_refresh else CacheMode.ENABLED,
        page_timeout=timeout_ms,
        delay_before_return_html=wait_ms / 1000 if wait_ms > 0 else 0,
        remove_overlay_elements=True,
        process_iframes=True,
        scan_full_page=scan_full_page,
        max_scroll_steps=max_scroll_steps,
    )
    return browser_config, run_config


async def _scrape(payload: dict[str, Any]) -> dict[str, Any]:
    from crawl4ai import AsyncWebCrawler

    url = payload["url"]
    options = payload.get("options") or {}
    browser_config, run_config = _build_configs(options)

    with contextlib.redirect_stdout(sys.stderr):
        async with AsyncWebCrawler(config=browser_config) as crawler:
            result = await crawler.arun(url=url, config=run_config)
    return {"success": bool(result.success), "data": _serialize_result(result)}


async def _crawl(payload: dict[str, Any]) -> dict[str, Any]:
    from crawl4ai import AsyncWebCrawler

    url = payload["url"]
    options = payload.get("options") or {}
    browser_config, run_config = _build_configs(options)
    max_pages = int(options.get("maxPages") or 25)

    with contextlib.redirect_stdout(sys.stderr):
        async with AsyncWebCrawler(config=browser_config) as crawler:
            listing = await crawler.arun(url=url, config=run_config)
            listing_page = _serialize_result(listing)
            candidate_urls = [
                href
                for href in listing_page["links"]
                if _allowed_url(url, href, options)
            ][:max_pages]

            pages = [listing_page]
            if candidate_urls:
                results = await crawler.arun_many(urls=candidate_urls, config=run_config)
                pages.extend(_serialize_result(result) for result in results)

    return {"success": True, "data": pages[:max_pages]}


async def _main() -> None:
    mode = sys.argv[1] if len(sys.argv) > 1 else ""
    payload = json.loads(sys.stdin.read() or "{}")

    if mode == "scrape":
        print(json.dumps(await _scrape(payload)))
        return
    if mode == "crawl":
        print(json.dumps(await _crawl(payload)))
        return

    _json_error(f"Unknown Crawl4AI worker mode: {mode}")


if __name__ == "__main__":
    try:
        asyncio.run(_main())
    except Exception as exc:
        _json_error(str(exc))
