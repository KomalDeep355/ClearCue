"""Heuristic 'what does this policy NOT say?' check against data/disclosure_schema.json.
Keyword-based on purpose: transparent, fast, and easy to evaluate. Treat results as hints."""
import json
import re
from typing import List

from app.config import SCHEMA_PATH
from app.schemas import Clause


def load_schema() -> List[dict]:
    return json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))["topics"]


def check_gaps(clauses: List[Clause]) -> List[dict]:
    results = []
    for topic in load_schema():
        pats = [re.compile(p, re.I) for p in topic["patterns"]]
        hits = [c for c in clauses if any(p.search(c.text) for p in pats)]
        results.append({
            "id": topic["id"], "label": topic["label"], "question": topic["question"],
            "status": "mentioned" if hits else "not_found",
            "clause_ids": [c.id for c in hits[:3]],
            "evidence": [c.text for c in hits[:1]],
        })
    return results
