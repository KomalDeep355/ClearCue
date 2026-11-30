# ClearCue — resume material

Use only features that are implemented and results that you have measured.

**Project line:** ClearCue — Evidence-first, privacy-conscious document explainer | JavaScript, Firebase AI Logic, Gemini Nano, Vite, BM25, PDF.js

**Possible bullets after validation:**
- Built a browser-first document Q&A application that segments agreements locally, retrieves relevant clauses with BM25, and checks generated quotations against the source before displaying answers.
- Implemented hybrid inference with Firebase AI Logic, attempting on-device processing first and requiring user consent before cloud escalation; added a Private mode that blocks cloud requests.
- Added local PDF/TXT ingestion, red-flag and disclosure-gap scans, clause-level version comparison, voice input and a counts-only privacy ledger.
- Evaluated retrieval and answer grounding on [N] manually annotated questions across [N] real policies; achieved [measured Recall@6], [human-reviewed evidence-support rate] and [correct abstention rate].

**Interview talking points:** deterministic quote matching vs semantic support; why private mode fails closed; explicit cloud consent; local retrieval reduces the text sent to the model; differences between lexical version diff and semantic change detection; benchmark design and failure cases.
