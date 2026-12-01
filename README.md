# ClearCue — Understand Before You Agree

**A privacy-first, evidence-linked AI assistant that explains privacy policies before you click "I agree". It runs on-device first and uses cloud AI only with your explicit consent.**

Built for **#BuildHybridAI 2026** with **Firebase AI Logic hybrid inference**.

| | |
|---|---|
| **Live app** | https://clearcue-6ac00.web.app |
| **Author** | Komal Deep ([@KomalDeep355](https://github.com/KomalDeep355)) |
| **Licence** | [MIT](LICENSE) |

<!-- Screenshots: add 3 images in docs/screenshots/ and uncomment.
![Privacy Nutrition Label](docs/screenshots/nutrition-label.png)
![Evidence view](docs/screenshots/evidence.png)
![Consent and Private mode](docs/screenshots/consent.png)
-->

---

## For judges: start here (60 seconds)

1. Open **https://YOUR_PROJECT_ID.web.app** in **desktop Chrome 139+**. No login or credentials needed.
2. Click **Load sample policy** (synthetic) or upload/paste any privacy policy (text or PDF).
3. Look at the **Privacy Nutrition Label**. Click any finding to jump to the exact clause it came from.
4. Ask a question the policy answers, then one it does not. Compare the two responses.
5. Request a cloud answer and watch the **consent dialog**. Turn on **Private mode** and confirm cloud inference is blocked.
6. Open the **privacy ledger** to see where each request ran (on-device or cloud).

Full step-by-step test script: [How to test ClearCue](#how-to-test-clearcue).

### Where each judging criterion is addressed

| Criterion | Where to look |
|---|---|
| **Technological implementation** | [How hybrid inference works](#how-hybrid-inference-works), [Architecture](#architecture), [Evidence verification](#evidence-verification-how-we-avoid-invented-answers), [Testing](#how-to-test-clearcue) |
| **Design** | [Features](#features), screenshots above, [Design principles](#design-principles) |
| **Potential impact** | [Problem](#the-problem), [Who it helps](#who-it-helps), [Roadmap](#roadmap) |
| **Quality of the idea** | [What makes ClearCue different](#what-makes-clearcue-different), [Why hybrid inference is the right fit](#why-hybrid-inference-is-the-right-fit) |

---

## Table of contents

1. [The problem](#the-problem)
2. [The solution](#the-solution)
3. [Who it helps](#who-it-helps)
4. [What makes ClearCue different](#what-makes-clearcue-different)
5. [Features](#features)
6. [Why hybrid inference is the right fit](#why-hybrid-inference-is-the-right-fit)
7. [How hybrid inference works](#how-hybrid-inference-works)
8. [Architecture](#architecture)
9. [Evidence verification: how we avoid invented answers](#evidence-verification-how-we-avoid-invented-answers)
10. [Privacy Nutrition Label: how categories are determined](#privacy-nutrition-label-how-categories-are-determined)
11. [Retrieval and model evaluation](#retrieval-and-model-evaluation)
12. [Privacy and security model](#privacy-and-security-model)
13. [Design principles](#design-principles)
14. [Technology stack](#technology-stack)
15. [Browser support and fallbacks](#browser-support-and-fallbacks)
16. [How to test ClearCue](#how-to-test-clearcue)
17. [Getting started (run locally)](#getting-started-run-locally)
18. [Deploying to Firebase Hosting](#deploying-to-firebase-hosting)
19. [Project structure](#project-structure)
20. [Honest limitations](#honest-limitations)
21. [Roadmap](#roadmap)
22. [Data, model and licence acknowledgements](#data-model-and-licence-acknowledgements)

---

## The problem

Privacy policies are long, written in legal language, and almost nobody reads them. The disclosures that matter most are the hardest to find: what data is collected, who it is shared with, how long it is kept, whether it can be deleted, and whether it is used to train AI.

Existing AI "policy summarisers" often make this worse:

1. **Unverifiable output.** They produce fluent summaries with no way to check them against the source text.
2. **Privacy-hostile architecture.** They upload the whole policy, and often the user's questions, to a cloud model. A tool meant to protect privacy asks for trust before it has earned any.
3. **Overconfidence.** When a policy is silent on something, a language model will often answer anyway.

## The solution

ClearCue converts a privacy policy into a **structured, evidence-linked explanation** and does as much as possible **on the user's device**.

- **Evidence first:** every finding and answer links to the exact clause it came from.
- **Honest about gaps:** when a policy does not say something, ClearCue reports **Not found** or **Unclear** instead of guessing.
- **Local first:** parsing, clause segmentation, retrieval and the Nutrition Label run in the browser.
- **Consent for cloud:** AI runs on-device when possible. Cloud inference requires explicit user approval, and **Private mode** blocks it completely.

## Who it helps

- **Everyday users** deciding whether to accept a service's terms.
- **Parents and students** checking apps and school tools.
- **Small businesses and freelancers** reviewing vendor policies without a legal team.
- **Privacy-conscious users** who do not want a document analysis tool to see their data.

## What makes ClearCue different

| Typical policy summariser | ClearCue |
|---|---|
| General summary | Structured disclosure categories (Privacy Nutrition Label) |
| Unsupported claims | Every finding links to its source clause |
| Reports what the policy says | Also surfaces what is **unclear or missing** |
| Sends the document to the cloud by default | **On-device first**, cloud only with consent |
| Opaque processing | Privacy ledger shows where each request ran |
| Answers even without evidence | Evidence check can refuse to answer |

## Features

| Feature | Description |
|---|---|
| **Privacy Nutrition Label** | Six categories: data collection, collection purposes, third-party sharing, retention, deletion rights, AI-training use. Each is marked **Found / Unclear / Not found**. |
| **Clause-level evidence** | Click any finding to jump to the supporting clause in the original document. |
| **Policy Q&A** | Ask plain-language questions; answers are grounded in retrieved clauses with citations. |
| **Honest uncertainty** | If evidence is insufficient, the answer says so. |
| **Local-first processing** | Parsing, segmentation, BM25 retrieval and labelling run in the browser. |
| **Hybrid AI routing** | On-device first, cloud as an opt-in fallback, via Firebase AI Logic. |
| **Explicit cloud consent** | A consent dialog appears before any cloud inference. |
| **Private mode** | Hard-blocks all cloud inference. |
| **Privacy ledger** | A local log of what was processed, where (device or cloud), and when. |
| **Text and PDF input** | Paste text or upload a PDF. |

## Why hybrid inference is the right fit

Hybrid inference is the reason ClearCue is worth building, not a technical decoration.

- **The data is sensitive by nature.** People analyse contracts and policies they are about to accept; many do not want those sent to a third party.
- **On-device inference gives privacy by default** and works offline once the page is loaded.
- **Cloud inference gives reach.** Not every browser or device supports on-device models, so the cloud path keeps the product usable, with consent.
- **Routing is a product decision.** The user's privacy preference (Private mode, consent) controls which path runs, not just device capability.

## How hybrid inference works

ClearCue uses the **Firebase AI Logic** web SDK in hybrid mode.

```text
Question + retrieved clauses
        │
        ▼
 Is Private mode on? ── yes ──► On-device only
        │ no                      (if unavailable: show retrieved evidence only)
        ▼
 On-device model available? ── yes ──► Run on-device (Chrome Prompt API)
        │ no
        ▼
 Has the user consented to cloud? ── no ──► Show consent dialog
        │ yes                                  │ declined ──► Retrieved evidence only
        ▼
 Cloud inference (Gemini via Firebase AI Logic, protected by App Check)
        │
        ▼
 Answer + citations ──► privacy ledger entry (where it ran, when)
```

Routing summary:

| Situation | Behaviour |
|---|---|
| Private mode on, on-device available | Runs on-device |
| Private mode on, on-device unavailable | No generated answer; retrieved evidence shown |
| Private mode off, on-device available | Runs on-device |
| Private mode off, on-device unavailable, consent given | Cloud inference |
| Private mode off, on-device unavailable, no consent | Consent dialog; if declined, retrieved evidence only |

> Update this table if your implementation routes differently. It must match the code.

## Architecture

```mermaid
flowchart TD
    U[User] -->|Upload or paste policy| UI[ClearCue Web UI<br/>Vite + JavaScript]

    subgraph Browser["In the browser (local-first)"]
        UI --> P[Parser<br/>text / PDF]
        P --> S[Clause segmenter<br/>stable clause IDs]
        S --> IDX[BM25 index]
        S --> NL[Nutrition Label engine<br/>6 disclosure categories]
        IDX --> RR[Reranker<br/>learned model if loaded, else BM25 only]
        RR --> EV[Evidence verifier]
        NL --> UI
        EV --> ORCH[Inference orchestrator]
        MODE{Private mode?<br/>Consent state?}
        ORCH --> MODE
        LEDGER[(Local privacy ledger)]
        ORCH --> LEDGER
    end

    MODE -->|On-device available| OND[On-device model<br/>Chrome Prompt API]
    MODE -->|Consent given, not private| FB[Firebase AI Logic SDK]

    subgraph Firebase["Firebase (cloud, opt-in only)"]
        FB --> AC[App Check<br/>reCAPTCHA Enterprise]
        AC --> GEM[Gemini cloud model]
    end

    OND --> ORCH
    GEM --> ORCH
    ORCH -->|Grounded answer + citations| UI
    HOST[Firebase Hosting] -.serves.-> UI
```

### Pipeline, step by step

1. **Ingest.** The policy is read in the browser. It is not uploaded to a ClearCue server.
2. **Segment.** Text is split into clauses with stable IDs so that citations always point to a real location.
3. **Index.** A BM25 index is built over the clauses.
4. **Classify.** Pattern rules populate the six Nutrition Label categories and attach supporting clause IDs.
5. **Retrieve.** For a question, BM25 returns candidate clauses. An optional learned reranker reorders them.
6. **Verify.** An evidence check decides whether the retrieved clauses are sufficient to answer.
7. **Generate.** The orchestrator picks on-device or cloud (per Private mode and consent) and prompts the model with **only the retrieved clauses**.
8. **Present.** The UI shows the answer with clickable citations and writes a ledger entry.

## Evidence verification: how we avoid invented answers

Fluent text is not trustworthy text, so ClearCue puts guardrails around generation:

- **Closed-book prompting.** The model receives only the retrieved clauses and is instructed to answer from them alone.
- **Sufficiency check.** If retrieval returns no clause above the relevance threshold, ClearCue returns "the policy does not specify this" and does not call the model.
- **Citations required.** Answers show the clauses they relied on, so users can verify in one click.
- **Status labels.** Nutrition Label findings use **Found / Unclear / Not found** rather than binary yes/no.

> Replace the bullets above with exactly what your code does. Describe thresholds and checks only if they exist.

## Privacy Nutrition Label: how categories are determined

Each of the six categories is determined by pattern and keyword rules over clauses, then linked to the supporting clause IDs.

| Category | What it looks for |
|---|---|
| Data collection | Statements about what personal data is collected |
| Collection purposes | Why data is collected or used |
| Third-party sharing | Sharing or selling data with partners, advertisers, affiliates |
| Retention | How long data is kept |
| Deletion rights | Ability to request deletion or access |
| AI training | Use of data to train or improve AI or machine-learning models |

**Status definitions**

- **Found:** a clause clearly addresses the category.
- **Unclear:** related language exists but is vague or conditional.
- **Not found:** no relevant clause was detected.

This is a rule-based classifier. See [Honest limitations](#honest-limitations).

## Retrieval and model evaluation
 
- **Baseline:** BM25 over clause-level segments.
- **Learned relevance model:** a scikit-learn model trained on **PrivacyQA** question-evidence data to rerank BM25 candidates.
**Deployment status:** BM25 fallback in the deployed build; the learned reranker is an experimental offline component.
 
| Method | Recall@6 | nDCG@6 |
|---|---|---|
| BM25 only | 0.1267 | 0.2569 |
| BM25 + learned reranker | 0.1356 | 0.2760 |
 
**Dataset:** PrivacyQA.
 
**Evaluation note:** Results are from the original PrivacyQA training/test annotations. Exact split sizes and MRR were not recorded in the available experiment outputs. The reranker shows modest improvements in both recorded metrics. Results are experimental and should not be interpreted as production performance guarantees.

## Privacy and security model

| Concern | How ClearCue handles it |
|---|---|
| Where is the policy processed? | In the browser. There is no ClearCue server that receives or stores documents. |
| When does data leave the device? | Only for cloud inference, and only after explicit consent. Private mode blocks it entirely. |
| What is sent to the cloud? | The user's question and the retrieved clauses, not the full document. `FILL IN: confirm against your code.` |
| Can users see what happened? | Yes. The privacy ledger records each request and where it ran. |
| Abuse of cloud AI | Firebase App Check (reCAPTCHA Enterprise) restricts cloud calls to the real deployed app. |
| Secrets | `.env.local` is git-ignored. No debug tokens or private keys are committed. |
| Local development | Use an App Check debug token on localhost only; never commit it. |

Note: Firebase web config values are not secrets, but the App Check **debug token** and any private keys must stay out of the repository.

## Design principles

1. **Trust through evidence.** Every claim should be checkable in one click.
2. **Privacy by default.** The safest path is the default path.
3. **Consent is explicit.** Nothing leaves the device without a clear user action.
4. **Say "I don't know".** Uncertainty is shown, not hidden.
5. **Plain language.** Findings are readable by non-lawyers.
6. **Graceful degradation.** The app stays useful when on-device AI or cloud AI is unavailable.

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | JavaScript, Vite |
| AI orchestration | Firebase AI Logic (hybrid on-device + cloud) |
| On-device AI | Chrome Prompt API |
| Cloud AI | Gemini via Firebase AI Logic |
| Abuse protection | Firebase App Check with reCAPTCHA Enterprise |
| Hosting | Firebase Hosting |
| Retrieval | BM25 |
| Relevance model (offline training) | Python, scikit-learn, PrivacyQA |
| Tests | `npm test` |

## Browser support and fallbacks

| Capability | Requirement |
|---|---|
| App, Nutrition Label, retrieval, evidence view | Any modern browser |
| On-device AI | Desktop Chrome 139+ with the Prompt API enabled |
| Cloud AI | Any supported browser, with user consent and working App Check |

On browsers without on-device AI, ClearCue offers the consent-gated cloud path or retrieval-only evidence. It never claims on-device processing when that path is unavailable.

## How to test ClearCue

### Manual test script (about 5 minutes)

Use the live app: **https://clearcue-6ac00.web.app/** in desktop Chrome 139+. No credentials required.

| # | Action | Expected result |
|---|---|---|
| 1 | Open the app | Page loads over HTTPS without errors |
| 2 | Click **Load sample policy** | Policy text appears |
| 3 | Generate the Nutrition Label | Six categories appear with Found / Unclear / Not found |
| 4 | Click a finding | The app scrolls to and highlights the supporting clause |
| 5 | Ask: "Does this service share my data with third parties?" | Answer with clause citations |
| 6 | Ask a question the policy does not cover | The app says the policy does not specify; no invented answer |
| 7 | Request a cloud-processed answer | Consent dialog appears before any cloud call |
| 8 | Decline consent | No cloud call; retrieved evidence shown |
| 9 | Turn on **Private mode** and ask again | Cloud inference is blocked |
| 10 | Open the **privacy ledger** | Each request shows where it ran |
| 11 | Upload a text or PDF policy | Label and Q&A work on the new document |
| 12 | Open on a phone-size viewport | Layout is usable |

### Automated tests

```bash
cd hybrid-web
npm install
npm test
```

`FILL IN: what the tests cover (e.g. segmentation, BM25 ranking, label status rules, routing logic, consent/Private mode).`

### Verifying the cloud path

- Cloud calls only work on the deployed domain because App Check is tied to the registered reCAPTCHA Enterprise key.
- If a cloud request fails, check the browser Network tab and Firebase App Check metrics in the console.

## Getting started (run locally)

### Prerequisites

- Node.js 18+ and npm
- A Firebase project with **Firebase AI Logic** enabled
- A reCAPTCHA Enterprise key registered for App Check
- Desktop Chrome 139+ for the on-device path

### Install and run

```bash
git clone https://github.com/KomalDeep355/YOUR_REPO.git
cd YOUR_REPO/hybrid-web
npm install
cp .env.example .env.local    # then fill in your values
npm run dev
```

### Environment variables

Create `hybrid-web/.env.local` (never commit it). Use the names your code actually reads. Typical example:

```env
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_RECAPTCHA_ENTERPRISE_SITE_KEY=
```

### Local App Check (development only)

Register an App Check **debug token** for localhost in the Firebase Console. Do not add `localhost` to the production reCAPTCHA key, and never commit the token.

## Deploying to Firebase Hosting

```bash
cd hybrid-web
npm test
npm run build            # Vite outputs to dist/
npm install -g firebase-tools
firebase login
firebase init hosting    # public directory: dist | single-page app: Yes | GitHub builds: No
firebase deploy --only hosting
```

Environment values are read at build time, so confirm your production Firebase config and site key before running `npm run build`.

After deploying:

1. Add `YOUR_PROJECT_ID.web.app` and `YOUR_PROJECT_ID.firebaseapp.com` to the reCAPTCHA Enterprise key's allowed domains (domain only, no `https://`, no paths).
2. In Firebase Console, open **App Check** and confirm the Web app uses reCAPTCHA Enterprise.
3. Check App Check metrics before considering enforcement.
4. Test the public URL, not only localhost.

## Project structure

> Adjust this to match your repository.

```text
.
├── README.md
├── LICENSE
├── hybrid-web/
│   ├── src/
│   │   ├── parser/          # text and PDF ingestion
│   │   ├── segmenter/       # clause segmentation with stable IDs
│   │   ├── retrieval/       # BM25 and reranker hook
│   │   ├── label/           # Privacy Nutrition Label engine
│   │   ├── inference/       # Firebase AI Logic hybrid orchestrator
│   │   ├── privacy/         # Private mode, consent, ledger
│   │   └── ui/
│   ├── tests/
│   ├── firebase.json
│   └── package.json
├── training/                # Python: PrivacyQA reranker training and evaluation
└── docs/
    └── screenshots/
```

## Honest limitations

- ClearCue is an **informational tool**, not legal advice or a compliance checker.
- Nutrition Label classification is **keyword and pattern based**. It can miss relevant clauses or match incorrectly, so findings must be checked against the original text.
- Generated explanations can be wrong. Citations exist so users can verify.
- **On-device inference** needs desktop Chrome 139+ with the Prompt API enabled and is not universal.
- The **learned reranker** may not be bundled in the deployed build because of model redistribution questions; BM25 is the fallback. `Update to match what is deployed.`
- Scanned or image-only PDFs are not OCR'd.
- Policy-version comparison is a foundation, not a finished feature.
- Tested on `FILL IN: browsers and versions you actually tested`.

## Roadmap

- **Policy version comparison:** show what changed between versions of a policy.
- **Browser extension:** analyse a policy at the moment of sign-up.
- **OCR** for scanned documents.
- **More languages.**
- **Benchmarked classifier** to replace keyword rules, with a published evaluation.
- **Risk indicators** that highlight unusual or missing disclosures against a baseline of common practices.

## Data, model and licence acknowledgements

- **PrivacyQA** (Ravichander et al., 2019): used to train and evaluate the relevance model. Please follow the dataset's original licence and terms.
- **Sample policy:** the bundled sample is synthetic. `Change this if it is not.`
- **Google technologies:** Firebase, Firebase AI Logic, Firebase App Check, reCAPTCHA Enterprise, Gemini and Chrome built-in AI are used under their respective terms.
- **Third-party libraries:** see `package.json` and `training/requirements.txt` for dependencies and their licences.
- **ClearCue source code** is released under the [MIT License](LICENSE). The licence covers this repository's code only. It does not extend to third-party datasets or models.

---

**ClearCue: understand before you agree.**
