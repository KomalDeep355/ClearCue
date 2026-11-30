"""Fetch a policy page and extract readable text.
CLI:  python -m app.ingest.fetch <url> <slug> "<Title>"   -> saves data/policies/<slug>.txt"""
import json
import sys
from datetime import date

import httpx

from app.config import POLICY_DIR


def fetch_policy_text(url: str) -> str:
    r = httpx.get(url, timeout=20, follow_redirects=True, headers={"User-Agent": "Mozilla/5.0 (ClearCue)"})
    r.raise_for_status()
    html = r.text
    try:
        import trafilatura
        text = trafilatura.extract(html, include_comments=False, include_tables=False)
        if text and len(text) > 500:
            return text
    except Exception:
        pass
    from bs4 import BeautifulSoup
    soup = BeautifulSoup(html, "html.parser")
    for tag in soup(["script", "style", "nav", "footer", "header"]):
        tag.decompose()
    return "\n\n".join(p.get_text(" ", strip=True) for p in soup.find_all(["h1", "h2", "h3", "p", "li"]) if p.get_text(strip=True))


def save_policy(url: str, slug: str, title: str) -> None:
    POLICY_DIR.mkdir(parents=True, exist_ok=True)
    (POLICY_DIR / f"{slug}.txt").write_text(fetch_policy_text(url), encoding="utf-8")
    meta_path = POLICY_DIR / "sources.json"
    meta = json.loads(meta_path.read_text(encoding="utf-8")) if meta_path.exists() else {}
    meta[slug] = {"title": title, "url": url, "fetched": date.today().isoformat()}
    meta_path.write_text(json.dumps(meta, indent=2, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    if len(sys.argv) != 4:
        sys.exit('usage: python -m app.ingest.fetch <url> <slug> "<Title>"')
    save_policy(*sys.argv[1:4])
    print("saved", sys.argv[2])
