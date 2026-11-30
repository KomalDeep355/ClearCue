from collections import defaultdict
from typing import Dict, List

from app.qa.verify import quote_in_text


def gold_hit(gold_quotes: List[str], texts: List[str]) -> bool:
    """True if every gold quote appears in at least one of the given texts."""
    return all(any(quote_in_text(g, t) for t in texts) for g in gold_quotes) if gold_quotes else True


def mean(xs: List[float]) -> float:
    return round(sum(xs) / len(xs), 3) if xs else float("nan")


def by_lang(rows: List[dict], key: str) -> Dict[str, float]:
    groups = defaultdict(list)
    for r in rows:
        if r.get(key) is not None:
            groups[r["lang"]].append(float(r[key]))
    out = {lang: mean(v) for lang, v in groups.items()}
    out["ALL"] = mean([x for v in groups.values() for x in v])
    return out
