"""Split a policy into clauses while keeping character offsets, so every
quote can be traced back to the exact place in the original text."""
import re
from typing import List

from app.schemas import Clause

_SENT_SPLIT = re.compile(r'(?<=[.!?;])\s+(?=[A-Z0-9"“(•\-])')
_BLOCK = re.compile(r"\S[\s\S]*?(?=\n\s*\n|\Z)")


def _is_heading(block: str) -> bool:
    b = block.strip()
    if "\n" in b:
        return False
    if b.startswith("#"):
        return True
    return len(b) < 80 and not b.endswith((".", ":", ";", ",", "?"))


def segment(text: str, min_len: int = 15, max_len: int = 700) -> List[Clause]:
    clauses: List[Clause] = []
    section = ""
    for m in _BLOCK.finditer(text):
        block, base = m.group(0), m.start()
        if _is_heading(block):
            section = block.strip().lstrip("#").strip()
            continue
        spans, start = [], 0
        for sm in _SENT_SPLIT.finditer(block):
            spans.append((start, sm.start()))
            start = sm.end()
        spans.append((start, len(block)))
        for a, b in spans:
            raw = block[a:b]
            lead = len(raw) - len(raw.lstrip())
            piece = raw.strip()
            if len(piece) < min_len:
                continue
            if len(piece) > max_len:  # very long sentence: keep it, but cap for the prompt
                piece_end = base + a + lead + len(piece)
            else:
                piece_end = base + a + lead + len(piece)
            clauses.append(
                Clause(id=f"c{len(clauses)}", text=piece, section=section,
                       start=base + a + lead, end=piece_end)
            )
    return clauses
