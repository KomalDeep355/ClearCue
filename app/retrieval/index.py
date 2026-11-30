"""Hybrid retrieval: BM25 on the English query + (optional) multilingual dense
retrieval on the original question, fused with reciprocal rank fusion."""
import re
from typing import List, Optional, Tuple

import numpy as np
from rank_bm25 import BM25Okapi

from app.config import USE_EMBEDDINGS
from app.schemas import Clause

_TOKEN = re.compile(r"[a-z0-9]+")
_STOP = {"the", "a", "an", "of", "to", "and", "or", "is", "are", "we", "you", "your", "our", "in", "on", "for", "that", "this", "with", "may", "can", "be"}


def tokenize(s: str) -> List[str]:
    return [t for t in _TOKEN.findall(s.lower()) if t not in _STOP]


class PolicyIndex:
    def __init__(self, clauses: List[Clause], use_embeddings: Optional[bool] = None):
        self.clauses = clauses
        self.bm25 = BM25Okapi([tokenize(c.text + " " + c.section) or ["_"] for c in clauses])
        self.use_embeddings = USE_EMBEDDINGS if use_embeddings is None else use_embeddings
        self.vecs = None
        if self.use_embeddings:
            from app.retrieval.embed import embed_passages
            self.vecs = embed_passages([c.text for c in clauses])

    def _bm25_rank(self, english_query: str) -> List[int]:
        scores = self.bm25.get_scores(tokenize(english_query) or ["_"])
        return list(np.argsort(-scores))

    def _dense_rank(self, question: str) -> List[int]:
        from app.retrieval.embed import embed_query
        return list(np.argsort(-(self.vecs @ embed_query(question))))

    def search(self, english_query: str, original_question: str = "", k: int = 6) -> List[Tuple[Clause, float]]:
        rankings = [self._bm25_rank(english_query)]
        if self.vecs is not None:
            rankings.append(self._dense_rank(original_question or english_query))
        fused: dict = {}
        for r in rankings:
            for rank, idx in enumerate(r[: max(k * 4, 20)]):
                fused[idx] = fused.get(idx, 0.0) + 1.0 / (60 + rank)
        top = sorted(fused.items(), key=lambda kv: -kv[1])[:k]
        return [(self.clauses[i], s) for i, s in top]
