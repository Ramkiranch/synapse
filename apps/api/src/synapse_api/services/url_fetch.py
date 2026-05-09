import httpx
from bs4 import BeautifulSoup
from readability import Document


_HEADERS = {"User-Agent": "synapse-fetcher/0.1 (+https://github.com/)"}


async def fetch_readable(url: str, *, max_chars: int = 100_000) -> str:
    async with httpx.AsyncClient(timeout=20.0, follow_redirects=True, headers=_HEADERS) as client:
        resp = await client.get(url)
        resp.raise_for_status()

    doc = Document(resp.text)
    summary_html = doc.summary(html_partial=True)
    soup = BeautifulSoup(summary_html, "lxml")
    title = (doc.short_title() or "").strip()
    body = soup.get_text(separator="\n", strip=True)
    text = (f"{title}\n\n{body}" if title else body).strip()
    if len(text) > max_chars:
        text = text[:max_chars]
    return text
