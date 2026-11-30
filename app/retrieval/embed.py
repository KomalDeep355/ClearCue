"""Optional multilingual embeddings (USE_EMBEDDINGS=1). Lazy so the app runs without them."""
from typing import List

import numpy as np

from app.config import EMBED_MODEL

_model = None


def _load():
    global _model
    if _model is None:
        from sentence_transformers import SentenceTransformer  # pip install sentence-transformers
        _model = SentenceTransformer(EMBED_MODEL)
    return _model


def embed_passages(texts: List[str]) -> np.ndarray:
    return _load().encode([f"passage: {t}" for t in texts], normalize_embeddings=True)


def embed_query(text: str) -> np.ndarray:
    return _load().encode([f"query: {text}"], normalize_embeddings=True)[0]
