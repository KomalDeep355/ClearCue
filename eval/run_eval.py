"""Run the benchmark.
  python -m eval.run_eval --mode retrieval        # no API key needed (uses gold english_query)
  python -m eval.run_eval --mode retrieval --embeddings   # compare against multilingual embeddings
  python -m eval.run_eval --mode full             # needs LLM_API_KEY; measures answers end to end
Results are written to eval/results/ (git-ignored). Report the numbers you actually get."""
import argparse
import json
import time
from pathlib import Path

from app import config
from app.ingest.segment import segment
from app.qa.pipeline import ask
from app.retrieval.index import PolicyIndex
from eval.metrics import by_lang, gold_hit

ROOT = Path(__file__).resolve().parent


def load_questions():
    return [json.loads(l) for l in (ROOT / "questions.jsonl").read_text(encoding="utf-8").splitlines() if l.strip()]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--mode", choices=["retrieval", "full"], default="retrieval")
    ap.add_argument("--embeddings", action="store_true")
    ap.add_argument("--k", type=int, default=config.TOP_K)
    args = ap.parse_args()

    cache, rows = {}, []
    for q in load_questions():
        pid = q["policy"]
        if pid not in cache:
            text = (config.POLICY_DIR / f"{pid}.txt").read_text(encoding="utf-8")
            cl = segment(text)
            cache[pid] = (text, cl, PolicyIndex(cl, use_embeddings=args.embeddings))
        text, clauses, index = cache[pid]
        row = {"id": q["id"], "lang": q["question_lang"], "answerable": q["answerable"]}

        hits = index.search(q["english_query"], q["question"], k=args.k)
        row["recall_at_k"] = gold_hit(q["gold_quotes"], [c.text for c, _ in hits]) if q["answerable"] else None

        if args.mode == "full":
            r = ask(q["question"], index, text, answer_lang="en")  # add other answer langs for a cross-language grid
            ev_texts = [e.quote for e in r.evidence]
            if q["answerable"]:
                row["answered_with_evidence"] = bool(r.evidence)
                row["evidence_matches_gold"] = gold_hit(q["gold_quotes"], [e.clause_text for e in r.evidence])
            else:
                row["abstained"] = r.verdict == "not_specified"
            row["dropped_quote_warnings"] = sum("not found in the policy" in w for w in r.warnings)
            row["verdict"], row["quotes"] = r.verdict, ev_texts
        rows.append(row)

    summary = {m: by_lang(rows, m) for m in
               ["recall_at_k", "answered_with_evidence", "evidence_matches_gold", "abstained"]
               if any(m in r for r in rows)}
    out = {"mode": args.mode, "embeddings": args.embeddings, "k": args.k, "n": len(rows), "summary": summary, "rows": rows}
    (ROOT / "results").mkdir(exist_ok=True)
    path = ROOT / "results" / f"{args.mode}_{'emb' if args.embeddings else 'bm25'}_{int(time.time())}.json"
    path.write_text(json.dumps(out, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(summary, indent=2))
    print("saved", path)


if __name__ == "__main__":
    main()
