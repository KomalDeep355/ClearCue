import { initializeApp } from "firebase/app";
import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
} from "firebase/app-check";
import { getAI, GoogleAIBackend } from "firebase/ai";
import { getRemoteConfig, fetchAndActivate, getValue } from "firebase/remote-config";

const e = import.meta.env;
const firebaseConfig = {
  apiKey: e.VITE_FIREBASE_API_KEY,
  authDomain: e.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: e.VITE_FIREBASE_PROJECT_ID,
  appId: e.VITE_FIREBASE_APP_ID,
  messagingSenderId: e.VITE_FIREBASE_MESSAGING_SENDER_ID,
};
export const firebaseReady = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId);
export let app = null, ai = null;
export const runtimeConfig = { cloudModel: "gemini-3.5-flash-lite", maxClauses: 6, maxClauseChars: 450 };
export let appCheckReady = false;

if (firebaseReady) {
  app = initializeApp(firebaseConfig);
  // Debug tokens are for localhost only. Never commit a token or ship this setting in production.
  if (e.DEV && e.VITE_APPCHECK_DEBUG === "true") self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
  const siteKey = e.VITE_RECAPTCHA_SITE_KEY;
  if (siteKey) { initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(siteKey), isTokenAutoRefreshEnabled: true }); appCheckReady = true; }
  else console.warn("App Check site key missing. Firebase AI Logic requests will not pass enforced App Check.");
  ai = getAI(app, { backend: new GoogleAIBackend() });
  try {
    const rc = getRemoteConfig(app);
    rc.settings.minimumFetchIntervalMillis = e.DEV ? 60_000 : 3_600_000;
    rc.defaultConfig = { cloud_model: runtimeConfig.cloudModel, max_clauses: 6, max_clause_chars: 450 };
    await fetchAndActivate(rc);
    runtimeConfig.cloudModel = getValue(rc, "cloud_model").asString() || runtimeConfig.cloudModel;
    runtimeConfig.maxClauses = getValue(rc, "max_clauses").asNumber() || 6;
    runtimeConfig.maxClauseChars = getValue(rc, "max_clause_chars").asNumber() || 450;
  } catch (err) { console.warn("Remote Config unavailable; using safe local defaults.", err); }
}
