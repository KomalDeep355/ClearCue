from typing import Optional

from app import llm


def speech_to_text(audio: bytes, filename: str, language: Optional[str] = None) -> str:
    """Whisper-compatible transcription. `language` is an ISO-639-1 hint (hi, pa, en...)."""
    return llm.transcribe(audio, filename=filename, language=language)
