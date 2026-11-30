"""Speech-to-text error rate per language.
1. Record yourself (and friends/family) saying each question; save to eval/audio/<name>.webm|wav
2. List them in eval/stt_refs.jsonl: {"file":"q02.webm","lang":"hi","reference":"<what was said>"}
3. python -m eval.stt_eval        (needs STT_API_KEY / LLM_API_KEY)
Reports WER and CER per language. Mix in Hindi-English code-mixed sentences and report them separately."""
import json
from collections import defaultdict
from pathlib import Path

import jiwer

from app.speech.stt import speech_to_text

ROOT = Path(__file__).resolve().parent


def main():
    refs_path = ROOT / "stt_refs.jsonl"
    if not refs_path.exists():
        raise SystemExit("Create eval/stt_refs.jsonl first (see the docstring).")
    scores = defaultdict(lambda: {"wer": [], "cer": []})
    for line in refs_path.read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        r = json.loads(line)
        audio = (ROOT / "audio" / r["file"]).read_bytes()
        hyp = speech_to_text(audio, r["file"], r["lang"])
        scores[r["lang"]]["wer"].append(jiwer.wer(r["reference"], hyp))
        scores[r["lang"]]["cer"].append(jiwer.cer(r["reference"], hyp))
        print(r["lang"], r["file"], "|", hyp)
    for lang, s in scores.items():
        print(f"{lang}: WER {sum(s['wer'])/len(s['wer']):.3f}  CER {sum(s['cer'])/len(s['cer']):.3f}  (n={len(s['wer'])})")


if __name__ == "__main__":
    main()
