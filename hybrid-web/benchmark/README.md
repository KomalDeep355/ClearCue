# ClearCue benchmark

The included `questions.example.jsonl` contains one smoke-test item against the bundled **synthetic** policy. It is not a meaningful accuracy benchmark and must not be quoted as a result.

Run from `hybrid-web`:

```powershell
node benchmark/run-retrieval.mjs benchmark/questions.example.jsonl
```

For a defensible evaluation, create your own JSONL with one row per manually labelled question:

```json
{"id":"policy01-q01","policy_file":"public/policies/policy01.txt","question":"Can the company share data with advertisers?","gold_clause_ids":["c17"]}
```

Use 8–10 policies and at least 60 questions. Include answerable and unanswerable questions, and have a human reviewer copy the gold clause IDs from the source text. Keep the source URL, fetch date, language, and policy version in a separate manifest. Check reuse rights before committing full policy text.

This script evaluates only clause retrieval (Recall@6 and whether every gold clause appears in the retrieved set). It does not evaluate whether a generated explanation is semantically correct. Human-review a representative sample of answers and report:
- exact quote match rate;
- human-rated claim-support rate;
- correct abstention on unanswerable questions;
- on-device success share;
- cloud fallback rate;
- latency and failures, by language and device.

Do not merge benchmark rows or scores from the synthetic sample into the real-world evaluation.
