from typing import Dict, List, Optional

from app.config import TOP_K
from app.qa import answer as ans
from app.qa.verify import verify_evidence
from app.retrieval.index import PolicyIndex
from app.schemas import AskResponse, Clause


def ask(question: str, index: PolicyIndex, full_text: str, answer_lang: str = "en",
        english_query: Optional[str] = None) -> AskResponse:
    warnings: List[str] = []
    detected = ""
    if english_query is None:
        norm = ans.normalize_query(question)
        english_query, detected = norm["english_query"], norm["detected_lang"]

    hits = index.search(english_query, original_question=question, k=TOP_K)
    clauses: List[Clause] = [c for c, _ in hits]
    raw = ans.answer_from_clauses(question, clauses, answer_lang)

    clause_map: Dict[str, dict] = {c.id: c.model_dump() for c in clauses}
    evidence, w = verify_evidence(raw["evidence"], clause_map, full_text)
    warnings += w

    verdict = raw["verdict"]
    if verdict != "not_specified" and not evidence:
        warnings.append("The answer could not be backed by a verifiable quote, so it is shown as 'not specified'.")
        verdict = "not_specified"
        raw["explanation"] = raw["explanation"] or "The policy text does not clearly answer this."

    return AskResponse(
        verdict=verdict, explanation=raw["explanation"], why_it_matters=raw["why_it_matters"],
        evidence=evidence, follow_ups=raw["follow_ups"], english_query=english_query,
        detected_lang=detected, warnings=warnings, retrieved_clause_ids=[c.id for c in clauses],
    )
