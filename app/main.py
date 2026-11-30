import json
import time
from collections import defaultdict, deque
from typing import Dict

from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app import config
from app.ingest.segment import segment
from app.qa import gaps as gaps_mod
from app.qa.pipeline import ask as run_ask
from app.retrieval.index import PolicyIndex
from app.schemas import AskRequest, AskResponse
from app.speech.stt import speech_to_text

app = FastAPI(title="ClearCue (legacy API)")

POLICIES: Dict[str, dict] = {}  # id -> {title, url, text, clauses, index}
_hits: Dict[str, deque] = defaultdict(deque)


def load_policies() -> None:
    meta_path = config.POLICY_DIR / "sources.json"
    meta = json.loads(meta_path.read_text(encoding="utf-8")) if meta_path.exists() else {}
    for f in sorted(config.POLICY_DIR.glob("*.txt")):
        text = f.read_text(encoding="utf-8")
        clauses = segment(text)
        info = meta.get(f.stem, {})
        POLICIES[f.stem] = {
            "title": info.get("title", f.stem), "url": info.get("url", ""),
            "fetched": info.get("fetched", ""), "text": text, "clauses": clauses,
            "index": PolicyIndex(clauses),
        }


load_policies()


def rate_limit(request: Request) -> None:
    ip = request.client.host if request.client else "?"
    now, q = time.time(), _hits[ip]
    while q and now - q[0] > 60:
        q.popleft()
    if len(q) >= config.RATE_LIMIT_PER_MIN:
        raise HTTPException(429, "Too many requests. Please wait a minute.")
    q.append(now)


@app.get("/api/health")
def health():
    return {"ok": True, "policies": len(POLICIES), "llm_configured": bool(config.LLM_API_KEY)}


@app.get("/api/policies")
def list_policies():
    return [{"id": k, "title": v["title"], "url": v["url"], "fetched": v["fetched"],
             "clauses": len(v["clauses"])} for k, v in POLICIES.items()]


@app.get("/api/languages")
def languages():
    return config.LANGUAGES


def _resolve(req_policy_id, req_text):
    if req_text:
        if len(req_text) > config.MAX_POLICY_CHARS:
            raise HTTPException(413, "Policy text is too long.")
        clauses = segment(req_text)
        if not clauses:
            raise HTTPException(422, "Could not find any sentences in the pasted text.")
        return req_text, clauses, PolicyIndex(clauses)
    p = POLICIES.get(req_policy_id or "")
    if not p:
        raise HTTPException(404, "Unknown policy. Pick one from /api/policies or paste text.")
    return p["text"], p["clauses"], p["index"]


@app.post("/api/ask", response_model=AskResponse)
def ask(req: AskRequest, request: Request):
    rate_limit(request)
    text, _, index = _resolve(req.policy_id, req.policy_text)
    try:
        return run_ask(req.question, index, text, req.answer_lang)
    except RuntimeError as e:  # e.g. missing API key
        raise HTTPException(503, str(e))


@app.get("/api/gaps/{policy_id}")
def gaps(policy_id: str):
    p = POLICIES.get(policy_id)
    if not p:
        raise HTTPException(404, "Unknown policy.")
    return gaps_mod.check_gaps(p["clauses"])


@app.post("/api/transcribe")
async def transcribe(request: Request, audio: UploadFile = File(...), language: str = Form("")):
    rate_limit(request)
    data = await audio.read()
    if len(data) > config.MAX_AUDIO_MB * 1024 * 1024:
        raise HTTPException(413, f"Audio is larger than {config.MAX_AUDIO_MB} MB.")
    try:
        text = speech_to_text(data, audio.filename or "audio.webm", language or None)
    except RuntimeError as e:
        raise HTTPException(503, str(e))
    return {"text": text}


@app.get("/")
def index():
    return FileResponse(config.WEB_DIR / "index.html")


app.mount("/static", StaticFiles(directory=config.WEB_DIR), name="static")
