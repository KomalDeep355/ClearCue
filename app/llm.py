"""One thin client for any OpenAI-compatible endpoint (OpenAI, Groq, local servers)."""
import json
from typing import Optional

from openai import OpenAI

from app import config

_chat_client: Optional[OpenAI] = None
_stt_client: Optional[OpenAI] = None


def _chat() -> OpenAI:
    global _chat_client
    if _chat_client is None:
        if not config.LLM_API_KEY:
            raise RuntimeError("LLM_API_KEY is not set. Copy .env.example to .env and fill it in.")
        _chat_client = OpenAI(api_key=config.LLM_API_KEY, base_url=config.LLM_BASE_URL)
    return _chat_client


def _stt() -> OpenAI:
    global _stt_client
    if _stt_client is None:
        if not config.STT_API_KEY:
            raise RuntimeError("STT_API_KEY (or LLM_API_KEY) is not set.")
        _stt_client = OpenAI(api_key=config.STT_API_KEY, base_url=config.STT_BASE_URL)
    return _stt_client


def chat_json(system: str, user: str, temperature: float = 0.0) -> dict:
    r = _chat().chat.completions.create(
        model=config.LLM_MODEL,
        temperature=temperature,
        response_format={"type": "json_object"},
        messages=[{"role": "system", "content": system}, {"role": "user", "content": user}],
    )
    return json.loads(r.choices[0].message.content)


def transcribe(audio: bytes, filename: str = "audio.webm", language: Optional[str] = None) -> str:
    kwargs = {"model": config.STT_MODEL, "file": (filename, audio)}
    if language:
        kwargs["language"] = language
    return _stt().audio.transcriptions.create(**kwargs).text.strip()
