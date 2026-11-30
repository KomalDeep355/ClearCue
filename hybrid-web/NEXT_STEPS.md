# ClearCue: next implementation steps

This patch focuses on the most important correctness and privacy issue before adding more features: making the inference route explicit.

## Files changed in this patch

1. `src/ai/router.js`
   - Replaced `PREFER_ON_DEVICE` with `ONLY_ON_DEVICE` for local inference.
   - Uses `ONLY_IN_CLOUD` only when the caller explicitly requests cloud mode.
   - Awaits on-device model initialization before generation.
   - Independently blocks cloud inference when Private mode is enabled.
   - Reports the actual inference source when available.

2. `src/main.js`
   - Keeps the existing consent dialog before cloud fallback.
   - Passes Private mode state to the router even for cloud requests, so a last-second toggle cannot bypass the privacy rule.
   - Stops instead of sending arbitrary first clauses to the model when BM25 finds no relevant clause.
   - Uses an explicit `true` check for the App Check debug status label.

3. `src/ai/prompts.js`
   - Treats document clauses as untrusted data, not instructions.
   - Serializes the question and clauses as JSON in the prompt.
   - Tightens abstention and quotation instructions.

4. `src/firebase.js`
   - Enables the App Check debug token only when `VITE_APPCHECK_DEBUG=true` in a development build.

5. `.env.example`
   - Shows `VITE_APPCHECK_DEBUG=true` as the local-development setting. Set it to `false` in production.

6. `tests/core.test.js`
   - Adds prompt-boundary tests for document and question text.

7. `README.md`
   - Documents the explicit-only routing rule.

## Next steps on your Windows laptop

### Step 1 — Replace your project folder

1. Download the updated ZIP supplied with this response.
2. Extract it into a new folder, for example `D:\Projects\ClearCue-next`.
3. Do not overwrite your original folder until the new one passes the checks below.

### Step 2 — Install the correct runtime

Open PowerShell in `D:\Projects\ClearCue-next\hybrid-web` and run:

```powershell
node --version
npm --version
npm install
```

Use Node.js 22.12+ (or a supported Vite 7 version). If `node --version` is below that, install the current Node.js LTS first.

### Step 3 — Run the local tests and build

```powershell
npm test
npm run build
```

Expected test result: 8 passing tests. The build is a separate check and must pass before Firebase setup/deployment.

### Step 4 — Configure Firebase

1. Create or open your Firebase project.
2. Register a Web app and copy its Firebase config.
3. Enable Firebase AI Logic and select the Gemini Developer API backend.
4. Configure App Check for the web app with reCAPTCHA Enterprise.
5. Copy `.env.example` to `.env.local` and fill in the Firebase values and the reCAPTCHA site key.
6. For local development only, set `VITE_APPCHECK_DEBUG=true`. Start the app, copy the debug token from the browser console, and register it in Firebase App Check. Never commit the debug token.

Example PowerShell command:

```powershell
Copy-Item .env.example .env.local
notepad .env.local
```

### Step 5 — Run the app

```powershell
npm run dev
```

Test these cases in desktop Chrome on a supported device:

- English question with Private mode enabled: should use on-device inference only.
- English question with Private mode disabled and Nano available: should still use on-device inference first.
- Simulate an unavailable on-device model: the app should ask before cloud use.
- Decline the cloud prompt: no cloud call should occur.
- Accept the cloud prompt: the app may send the question and selected clauses only.
- Turn Private mode on before accepting a cloud fallback: the router should block it.
- Ask a question unrelated to the document: the app should abstain without sending an AI request.
- Use a malicious instruction inside the uploaded policy: it must be treated as document text, not followed.

### Step 6 — Deploy only after the checks pass

```powershell
npm run build
firebase login
firebase use --add
firebase deploy --only hosting
```

Set `VITE_APPCHECK_DEBUG=false` for production and configure the production reCAPTCHA Enterprise site key and allowed hostname before deploying.

## Still not validated

- A production Vite build and live Firebase integration have not been validated in this environment because dependencies/Firebase credentials are not available here.
- Gemini Nano availability depends on supported desktop Chrome, browser flags, device capability, and model download status.
- The model's `supported` field is a self-check, not a formal proof of semantic entailment.
- Hindi and Punjabi still require the cloud route in this version and must never be used in Private mode.
- Scanned PDFs still need OCR; this version extracts embedded PDF text only.
- Red flags, disclosure gaps, and version comparison remain heuristic tools, not legal determinations.
