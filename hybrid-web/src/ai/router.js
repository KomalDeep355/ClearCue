import { getGenerativeModel, InferenceMode } from "firebase/ai";
import { ai, firebaseReady, runtimeConfig } from "../firebase.js";
import { parseJSON } from "./parse.js";

/**
 * Privacy-critical rule:
 * Never use PREFER_ON_DEVICE here. That mode may silently fall back to cloud.
 * ClearCue uses ONLY_ON_DEVICE first and ONLY_IN_CLOUD only after main.js
 * has obtained the user's explicit consent.
 */
function modelFor(location) {
  if (!firebaseReady || !ai) {
    throw new Error("Firebase is not configured. Add your Firebase web app settings to .env.local.");
  }

  const onDevice = location === "device";

  return getGenerativeModel(ai, {
    mode: onDevice ? InferenceMode.ONLY_ON_DEVICE : InferenceMode.ONLY_IN_CLOUD,
    inCloudParams: {
      model: runtimeConfig.cloudModel,
      generationConfig: {
        temperature: 0,
        maxOutputTokens: 850,
        responseMimeType: "application/json",
      },
    },
    onDeviceParams: {
      createOptions: {
        expectedInputs: [{ type: "text", languages: ["en"] }],
        expectedOutputs: [{ type: "text", languages: ["en"] }],
      },
    },
  });
}

function sourceName(inferenceSource, requestedLocation) {
  if (inferenceSource === "ON_DEVICE") return "device";
  if (inferenceSource === "IN_CLOUD") return "cloud";
  // The request was made with an ONLY_* mode, so this fallback is not a
  // guess about automatic routing: the requested location was explicit.
  return requestedLocation;
}

/**
 * Run exactly one inference location.
 * - Default: ONLY_ON_DEVICE.
 * - forceCloud: ONLY_IN_CLOUD, and caller must already have obtained consent.
 * - Private mode categorically blocks forceCloud.
 */
export async function runAI(
  prompt,
  { privateMode = false, forceCloud = false, onProgress } = {},
) {
  if (privateMode && forceCloud) {
    throw new Error("Private mode is enabled. Cloud inference is blocked.");
  }

  const location = forceCloud ? "cloud" : "device";
  const model = modelFor(location);

  if (location === "device") {
    // This function is called from the user's Ask action. Await model setup
    // so inference does not race the model download/initialization.
    await model.initializeDeviceModel((progress) => {
      onProgress?.(Math.round(progress * 100));
    });
  }

  const result = await model.generateContent(prompt);
  const raw = result?.response?.text?.();
  const data = parseJSON(raw);

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("The AI returned an unreadable answer. Please try again.");
  }

  return {
    data,
    source: sourceName(result?.response?.inferenceSource, location),
  };
}
