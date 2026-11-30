"""Grounded answering. The model sees ONLY retrieved clauses and must return JSON
with verbatim quotes; app/qa/verify.py then checks every quote against the policy."""
from typing import List

from app import llm
from app.config import LANGUAGES
from app.schemas import Clause

QUERY_SYSTEM = (
    "You normalise a user's question about a privacy policy. Return JSON: "
    '{"english_query": "<question translated to English, keep it short and keyword-rich>", '
    '"detected_lang": "<ISO-639-1 code of the original question>"}'
)

ANSWER_SYSTEM = """You answer questions about ONE privacy policy using ONLY the numbered clauses provided.
Rules:
1. Never use outside knowledge about the company or law. If the clauses do not answer the question, verdict = "not_specified" and evidence = [].
2. Every claim must be backed by a quote copied VERBATIM (exact characters) from a clause. Do not paraphrase inside "quote".
3. verdict is one of: yes, no, partly, not_specified. Say "partly" when the policy gives conditions or exceptions.
4. Write "explanation", "why_it_matters" and "follow_ups" in {answer_lang}. Keep it plain and short (a person with no legal background must follow it). Keep quotes in the original language of the policy.
5. If the policy is vague or silent on part of the question, say so explicitly in the explanation.
Return JSON only:
{{"verdict": "...", "explanation": "...", "why_it_matters": "...",
  "evidence": [{{"clause_id": "c3", "quote": "..."}}],
  "follow_ups": ["...", "..."]}}"""


def normalize_query(question: str) -> dict:
    out = llm.chat_json(QUERY_SYSTEM, question)
    return {
        "english_query": (out.get("english_query") or question).strip(),
        "detected_lang": (out.get("detected_lang") or "").strip(),
    }


def answer_from_clauses(question: str, clauses: List[Clause], answer_lang: str) -> dict:
    lang_name = LANGUAGES.get(answer_lang, answer_lang)
    numbered = "\n".join(f"[{c.id}] ({c.section or 'no section'}) {c.text}" for c in clauses)
    user = f"Question: {question}\n\nClauses:\n{numbered}"
    out = llm.chat_json(ANSWER_SYSTEM.format(answer_lang=lang_name), user)
    verdict = out.get("verdict", "not_specified")
    if verdict not in {"yes", "no", "partly", "not_specified"}:
        verdict = "not_specified"
    return {
        "verdict": verdict,
        "explanation": out.get("explanation", ""),
        "why_it_matters": out.get("why_it_matters", ""),
        "evidence": out.get("evidence", []) or [],
        "follow_ups": (out.get("follow_ups", []) or [])[:3],
    }
