# ClearCue — submission checklist

- **Project:** ClearCue
- **Tagline:** Understand before you agree.
- **Platform:** Web (Chrome)
- **Live URL:** [add after Firebase Hosting deployment]
- **Public repository:** [add repository URL]
- **Demo video (3 minutes or less):** [public YouTube URL]

## Submission description

**Problem:** People routinely accept privacy policies, rental terms, job offers and other agreements without understanding important clauses. Legal language, long documents and language barriers make it difficult to make informed decisions.

**Solution:** ClearCue lets a person paste or upload a document, ask a question in plain language, and receive an answer grounded in selected source clauses. The app checks that quotations appear in the source and abstains when evidence is missing or weak.

**Hybrid AI:** ClearCue tries on-device inference first for supported English requests. If the device model is unavailable or the evidence check is weak, it asks the user before sending only the question and selected clauses to a cloud model through Firebase AI Logic. Private mode blocks cloud inference.

**Built during the competition:** [List only the changes actually completed during the event, with links to commits.]

**Measured results:** [Insert only results from the real benchmark. Do not use the synthetic sample's smoke-test score.]

**Limitations:** On-device support depends on desktop Chrome and compatible hardware. Hindi/Punjabi and non-English answer generation currently require cloud consent. Keyword scans are hints, not legal judgements. ClearCue is not legal advice.
