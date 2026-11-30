import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv()

ROOT = Path(__file__).resolve().parent.parent
POLICY_DIR = ROOT / "data" / "policies"
SCHEMA_PATH = ROOT / "data" / "disclosure_schema.json"
WEB_DIR = ROOT / "web"

LLM_API_KEY = os.getenv("LLM_API_KEY", "")
LLM_BASE_URL = os.getenv("LLM_BASE_URL") or None
LLM_MODEL = os.getenv("LLM_MODEL", "gpt-4o-mini")

STT_API_KEY = os.getenv("STT_API_KEY") or LLM_API_KEY
STT_BASE_URL = os.getenv("STT_BASE_URL") or LLM_BASE_URL
STT_MODEL = os.getenv("STT_MODEL", "whisper-1")

USE_EMBEDDINGS = os.getenv("USE_EMBEDDINGS", "0") == "1"
EMBED_MODEL = os.getenv("EMBED_MODEL", "intfloat/multilingual-e5-small")

RATE_LIMIT_PER_MIN = int(os.getenv("RATE_LIMIT_PER_MIN", "20"))
MAX_AUDIO_MB = int(os.getenv("MAX_AUDIO_MB", "10"))
MAX_POLICY_CHARS = 200_000
TOP_K = 6

LANGUAGES = {
    "en": "English", "hi": "Hindi", "pa": "Punjabi", "ta": "Tamil",
    "bn": "Bengali", "mr": "Marathi", "te": "Telugu", "gu": "Gujarati",
}
