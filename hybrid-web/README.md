# ClearCue — Understand before you agree.

ClearCue helps people understand privacy policies and other high-stakes documents before accepting them. It retrieves relevant clauses locally, answers with quotations, verifies that each quotation exists in the source, and abstains when evidence is weak.

**Hybrid privacy principle:** on-device inference is attempted first for English. If it is unavailable or the evidence check fails, ClearCue asks permission before sending only the question and retrieved clauses to the cloud. Private mode never uses cloud inference.

## What is in this repository?

- `../app/`, `../web/`, `../eval/`: the original Python/FastAPI research prototype and evaluation baseline. Kept for reproducibility; not used by the new hybrid frontend.
- `hybrid-web/`: new browser-first ClearCue application for the Firebase AI Logic hackathon.

## Feature set in `hybrid-web`

1. **Local document intake:** paste text or upload TXT/PDF; PDF text extraction occurs in the browser.
2. **Local clause retrieval:** BM25 selects candidates; an optional locally loaded PrivacyQA-trained relevance model can rerank them. Only top clauses enter the answer prompt, and BM25 remains the fallback.
3. **Evidence-first Q&A:** JSON answer, exact-quote matching, support self-check, conservative abstention.
4. **Verify-then-escalate:** the router uses `ONLY_ON_DEVICE` first (never `PREFER_ON_DEVICE`, which can silently use cloud); if unavailable or weak, the UI asks before using `ONLY_IN_CLOUD`.
5. **Private mode:** fail closed; no cloud request is made.
6. **Privacy ledger:** stores counts only (on-device answers, cloud answers, escalations), not questions or document text.
7. **Privacy Nutrition Label:** local keyword-based statuses for collection, purpose, sharing, retention, deletion rights and AI training, with links to matching source clauses.
8. **Red-flag scan:** transparent keyword matches for clauses worth reviewing.
9. **Disclosure-gap scan:** keyword-based topic coverage hints.
10. **Version comparison:** local clause-level diff for added, removed and changed text.
11. **Voice input:** browser speech recognition with editable transcript.
12. **Offline shell:** service worker caches the app shell and sample policy; cloud inference still requires internet, while on-device inference requires a downloaded supported model.

## Architecture

```mermaid
flowchart TD
  A[Paste / TXT / PDF / sample policy] --> B[Browser document buffer]
  B --> C[Clause segmenter + offsets]
  C --> D[Local BM25 retrieval]
  D --> E[Top relevant clauses]
  E --> F{Private mode?}
  F -->|Yes| G[Firebase AI Logic ONLY_ON_DEVICE]
  F -->|No| H[Try ONLY_ON_DEVICE first]
  H --> I{Model available and evidence passes?}
  I -->|Yes| J[Local quote verifier]
  I -->|No| K[Ask user for cloud consent]
  K -->|Decline| L[Abstain / explain]
  K -->|Allow| M[Firebase AI Logic ONLY_IN_CLOUD]
  M --> J
  G --> J
  J --> N[Verified answer + source badge]
  N --> O[Counts-only privacy ledger]
  C --> P[Red flags / gaps / version diff]
  C --> Q[Privacy Nutrition Label + source links]
```

### Privacy boundaries

- Document text, clause segmentation, retrieval, red-flag scan, disclosure-gap scan and version diff run in the browser.
- The cloud prompt contains the user's question and selected clauses only; the entire document is not uploaded.
- No Firebase Auth, Firestore, analytics, document uploads, or server-side document storage are used in this version.
- The privacy ledger persists aggregate counters in localStorage. It never stores document text or question content.
- Browser speech recognition may use a browser/vendor service. ClearCue displays that limitation; typing is the privacy-preserving fallback.
- A PDF is parsed locally into text. Scanned/image-only PDFs need OCR and are not supported by this version.

## Run locally (Windows PowerShell)

1. Install Node.js LTS (Node 22.12+ recommended; Vite 7 requires Node 20.19+ or 22.12+).
2. Open PowerShell in `ClearCue\hybrid-web`.
3. Install dependencies:

   ```powershell
   npm install
   ```

4. Create a Firebase project at https://console.firebase.google.com.
5. In Firebase Console, open **AI Services → AI Logic → Get started** and choose **Gemini Developer API**. This is the recommended no-cost way to get started; free quotas and availability are subject to Google's current limits. Do not assume unlimited free usage.
6. Register a Web app in Firebase Project settings and copy its config values.
7. Copy `.env.example` to `.env.local` and fill the `VITE_FIREBASE_*` values.
8. Register a reCAPTCHA Enterprise site key in Firebase App Check and put it in `VITE_RECAPTCHA_SITE_KEY` (also for localhost). For local App Check, keep `VITE_APPCHECK_DEBUG=true`. Start the app, open browser DevTools, copy the generated App Check debug token and register it under **App Check → Apps → Manage debug tokens**. Never commit that token.
9. Run:

   ```powershell
   npm run dev
   ```

10. Open the localhost URL printed by Vite. Use desktop Chrome 139+ for on-device inference. Enable `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input`, restart Chrome, then check `await LanguageModel.availability()` in DevTools. The model may need a separate download and compatible hardware/storage.

If the Firebase config is missing, the UI and local deterministic features can still load, but AI answers will not run. Cloud inference is never selected automatically: the UI must obtain consent, and the router independently blocks cloud inference while Private mode is enabled.

## Remote Config

Create these **Client** parameters in Firebase Remote Config:

| Parameter | Type | Suggested default |
|---|---|---|
| `cloud_model` | String | `gemini-3.5-flash-lite` |
| `max_clauses` | Number | `6` |
| `max_clause_chars` | Number | `450` |

Publish the template. Built-in defaults are used if Remote Config is unavailable. Keep model names changeable because model availability changes.

## Deploy to Firebase Hosting

1. In Firebase Console, register a production reCAPTCHA Enterprise site key in **App Check → Apps**. Add the deployed hostname to the reCAPTCHA site's allowed domains.
2. Put that public site key in `.env.local` as `VITE_RECAPTCHA_SITE_KEY`. Set `VITE_APPCHECK_DEBUG=false` for production. App Check enforcement is required for Firebase AI Logic.
3. Build:

   ```powershell
   npm run build
   ```

4. Install Firebase CLI and sign in:

   ```powershell
   npm install -g firebase-tools
   firebase login
   ```

5. From `hybrid-web`, select your Firebase project:

   ```powershell
   firebase use --add
   ```

6. Deploy:

   ```powershell
   firebase deploy --only hosting
   ```

7. Open the Hosting URL in a private/incognito window. Test the sample policy, a pasted policy, a TXT, a text-based PDF, private mode, and the cloud-consent flow. Test the on-device path on a compatible desktop Chrome machine.

## Test

```powershell
npm test
npm run build
```

The automated tests cover segmentation offsets, max clause length, BM25 retrieval, learned reranking, quote matching, red-flag detection and version diff. They do **not** measure LLM answer accuracy or multilingual quality.

## Optional PrivacyQA reranker

The browser can use a locally hosted relevance model trained with [PrivacyQA](https://github.com/AbhilashaRavichander/PrivacyQA_EMNLP). It reranks BM25 candidates only; it does not generate answers or replace exact evidence verification. Follow [the dataset and training guide](../docs/DATASET_AND_TRAINING.md) to reproduce its held-out metrics. Do not publish the dataset or trained artifact until you have reviewed the source terms; classifier metrics are not answer or legal-accuracy metrics.

## Benchmark before claiming results

Use 8–10 real policies that you are legally allowed to store or fetch at runtime, with 60+ manually reviewed questions across English, Hindi and Punjabi. Include at least 25% questions that the policy does not answer. Store exact gold quotations and have fluent speakers validate regional-language prompts. Compare on-device-only, cloud-only and hybrid runs using:
- evidence quote match rate;
- supported-claim rate (human-reviewed);
- correct abstention rate;
- on-device completion share;
- cloud escalation rate;
- latency and failure rate.

Do not put fabricated numbers in the README or submission. Keep the synthetic sample policy clearly labelled as synthetic.

## Known limitations

- On-device Firebase AI Logic for Web currently requires desktop Chrome 139+ and the Chrome Prompt API; it is not available on every laptop/browser.
- The first on-device model download can take time and needs sufficient device storage.
- The app's current on-device expected language is English. Hindi/Punjabi questions or non-English answer output use cloud only after consent; Private mode blocks them.
- The model's `supported` self-check is not a formal proof. Exact quote matching is deterministic, but semantic entailment still needs human-reviewed evaluation.
- Red flags and disclosure gaps are transparent keyword heuristics, not legal conclusions.
- Version comparison is lexical and can miss reordered or paraphrased meaning changes.
- PDF support extracts embedded text; image-only scans are not OCR'd.
- Voice availability and accuracy depend on the browser and speech service.
- This is not legal advice.

## Short pitch

**ClearCue — Understand before you agree.** A privacy-first document explainer that tries local AI first, shows the evidence behind every answer, and asks before escalating sensitive text to the cloud.
