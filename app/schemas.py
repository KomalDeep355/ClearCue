from typing import List, Optional

from pydantic import BaseModel, Field


class Clause(BaseModel):
    id: str
    text: str
    section: str = ""
    start: int
    end: int


class AskRequest(BaseModel):
    question: str = Field(min_length=2, max_length=1000)
    policy_id: Optional[str] = None
    policy_text: Optional[str] = None  # used when the user pastes a policy
    answer_lang: str = "en"


class Evidence(BaseModel):
    clause_id: str
    section: str = ""
    quote: str
    clause_text: str
    start: int  # character offset of the quote inside the full policy text (-1 if unknown)
    verified: bool


class AskResponse(BaseModel):
    verdict: str  # yes | no | partly | not_specified
    explanation: str
    why_it_matters: str = ""
    evidence: List[Evidence] = []
    follow_ups: List[str] = []
    english_query: str = ""
    detected_lang: str = ""
    warnings: List[str] = []
    retrieved_clause_ids: List[str] = []
