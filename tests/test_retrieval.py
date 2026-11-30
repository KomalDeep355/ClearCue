from pathlib import Path

from app.ingest.segment import segment
from app.retrieval.index import PolicyIndex

SAMPLE = (Path(__file__).resolve().parent.parent / "data/policies/acme-notes-sample.txt").read_text(encoding="utf-8")


def test_bm25_finds_retention_clause():
    idx = PolicyIndex(segment(SAMPLE), use_embeddings=False)
    top = [c.text for c, _ in idx.search("how long is my data kept after I close my account", k=3)]
    assert any("24 months" in t for t in top)


def test_bm25_finds_advertising_clause():
    idx = PolicyIndex(segment(SAMPLE), use_embeddings=False)
    top = [c.text for c, _ in idx.search("share data with advertisers", k=3)]
    assert any("advertising partners" in t for t in top)
