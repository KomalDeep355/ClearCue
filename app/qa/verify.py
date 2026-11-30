"""Evidence verification: a quote only counts if it really exists in the policy."""
import re
import unicodedata
from typing import Dict, List, Optional, Tuple

_QUOTES = {"“": '"', "”": '"', "‘": "'", "’": "'", "–": "-", "—": "-", "\u00a0": " "}


def normalize(s: str) -> str:
    s = unicodedata.normalize("NFKC", s)
    for a, b in _QUOTES.items():
        s = s.replace(a, b)
    return re.sub(r"\s+", " ", s).strip().casefold()


def quote_in_text(quote: str, text: str) -> bool:
    q = normalize(quote).strip(" .…")
    return len(q) >= 8 and q in normalize(text)


def locate(quote: str, full_text: str) -> int:
    """Best-effort character offset of the quote in the original policy."""
    idx = full_text.find(quote.strip())
    if idx >= 0:
        return idx
    words = quote.split()
    if len(words) >= 4:
        pat = r"\s+".join(re.escape(w) for w in words)
        m = re.search(pat, full_text, flags=re.I)
        if m:
            return m.start()
    return -1


def verify_evidence(
    evidence: List[dict], clause_map: Dict[str, dict], full_text: str
) -> Tuple[List[dict], List[str]]:
    """Returns (verified evidence, warnings). Unverified quotes are dropped, never shown."""
    verified, warnings = [], []
    for ev in evidence or []:
        quote = (ev.get("quote") or "").strip()
        cid = ev.get("clause_id", "")
        if not quote:
            continue
        source: Optional[dict] = clause_map.get(cid)
        if source and quote_in_text(quote, source["text"]):
            pass
        else:  # the model may cite the wrong clause id: look in the other retrieved clauses
            source = next((c for c in clause_map.values() if quote_in_text(quote, c["text"])), None)
        if source is None:
            if quote_in_text(quote, full_text):
                source = {"id": cid or "?", "text": quote, "section": ""}
            else:
                warnings.append("A quote returned by the model was not found in the policy and was dropped.")
                continue
        verified.append({
            "clause_id": source["id"], "section": source.get("section", ""),
            "quote": quote, "clause_text": source["text"],
            "start": locate(quote, full_text), "verified": True,
        })
    return verified, warnings
