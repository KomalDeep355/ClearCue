
const $ = (id) => document.getElementById(id);

const esc = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char]);

const API = {
  languages: "/api/languages",
  policies: "/api/policies",
  ask: "/api/ask",
  transcribe: "/api/transcribe",
  gaps: (id) => `/api/gaps/${encodeURIComponent(id)}`,
};

const VERDICT = {
  yes: "Yes, the policy says so",
  partly: "Partly addressed",
  no: "No, not according to this text",
  not_specified: "Not specified in the text",
};

let recorder = null;
let recordingStream = null;
let chunks = [];
let isRecording = false;

function setStatus(message, isError = false) {
  const status = $("mic-status");
  if (!status) return;
  status.textContent = message;
  status.classList.toggle("err", isError);
}

function setButtonLoading(isLoading) {
  const button = $("ask");
  if (!button) return;
  button.disabled = isLoading;
  button.innerHTML = isLoading
    ? '<span class="loading-label">Reading the policy…</span>'
    : 'Decode this for me <span aria-hidden="true">↗</span>';
}

function showError(message) {
  if ($("empty")) $("empty").hidden = true;
  if (!$("result")) return;
  $("result").hidden = false;
  $("result").innerHTML = `<p class="err">${esc(message)}</p>`;
}

async function getJSON(url, options = {}) {
  const response = await fetch(url, options);

  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error(
      response.ok
        ? "The server returned an unreadable response."
        : `Request failed (${response.status}).`
    );
  }

  if (!response.ok) {
    throw new Error(
      data.detail || data.message || `Request failed (${response.status}).`
    );
  }

  return data;
}

function populateSelect(select, entries, selectedValue) {
  if (!select) return;
  select.replaceChildren();

  for (const [value, label] of entries) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    option.selected = value === selectedValue;
    select.appendChild(option);
  }
}

function setupClearCueHelpWidget() {
  const launcher = $("help-launcher");
  const panel = $("help-panel");
  const closeButton = $("help-close");
  const form = $("help-form");
  const helpQuestion = $("help-question");

  if (!launcher || !panel) return;

  const setOpen = (open) => {
    panel.hidden = !open;
    launcher.setAttribute("aria-expanded", String(open));

    if (open) {
      const firstAction = panel.querySelector("[data-help-action]");
      if (firstAction) firstAction.focus();
      else closeButton?.focus();
    } else {
      launcher.focus();
    }
  };

  launcher.setAttribute("aria-controls", "help-panel");
  launcher.setAttribute("aria-expanded", "false");
  panel.hidden = true;

  launcher.addEventListener("click", () => {
    setOpen(panel.hidden);
  });

  closeButton?.addEventListener("click", () => setOpen(false));

  panel.querySelectorAll("[data-help-action]").forEach((button) => {
    button.addEventListener("click", () => {
      const action = button.dataset.helpAction;
      setOpen(false);

      if (action === "ask") {
        scrollToSection("assistant");
        $("question")?.focus({ preventScroll: true });
      }

      if (action === "evidence") {
        scrollToSection("result");

        if ($("result")?.hidden) {
          setStatus(
            "Ask a policy question first. Its supporting evidence will appear here."
          );
          $("question")?.focus({ preventScroll: true });
        }
      }

      if (action === "voice") {
        scrollToSection("mic");
        setStatus(
          "Select Speak to record your question. Your browser may ask for microphone permission."
        );
      }

      if (action === "gaps") {
        scrollToSection("gaps");
      }
    });
  });

  form?.addEventListener("submit", (event) => {
    event.preventDefault();

    const question = helpQuestion?.value.trim();

    if (!question) {
      helpQuestion?.focus();
      return;
    }

    $("question").value = question;
    setOpen(false);
    scrollToSection("assistant");
    $("question").focus({ preventScroll: true });

    setStatus(
      'Question added. Choose a policy and select "Decode this for me" when you are ready.'
    );
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !panel.hidden) {
      setOpen(false);
    }
  });
}

function scrollToSection(id) {
  const target = $(id);
  if (!target) return;

  target.scrollIntoView({
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth",
    block: "start",
  });
}

async function init() {
  setupMobileNavigation();
  setupTopicCards();
  setupQuestionShortcuts();
  setupClearCueHelpWidget();

  try {
    const [languages, policies] = await Promise.all([
      getJSON(API.languages),
      getJSON(API.policies),
    ]);

    populateSelect(
      $("qlang"),
      Object.entries(languages),
      Object.hasOwn(languages, "hi") ? "hi" : Object.keys(languages)[0]
    );

    populateSelect(
      $("alang"),
      Object.entries(languages),
      Object.hasOwn(languages, "pa") ? "pa" : Object.keys(languages)[0]
    );

    const policyEntries = policies.map((policy) => [
      policy.id,
      policy.title,
    ]);

    if (policyEntries.length) {
      populateSelect($("policy"), policyEntries, policyEntries[0][0]);
      await loadGaps();
    } else {
      populateSelect(
        $("policy"),
        [["", "No sample policies available"]],
        ""
      );

      $("gaps").innerHTML =
        "<li>Add a policy file to the project's data/policies folder.</li>";
    }

    $("policy").addEventListener("change", loadGaps);
    $("ask").addEventListener("click", () => ask());
    $("mic").addEventListener("click", toggleMic);

    $("paste").addEventListener("input", () => {
      if ($("paste").value.trim()) {
        setStatus("Using your pasted policy text.");
      } else {
        setStatus("");
      }
    });
  } catch (error) {
    populateSelect(
      $("policy"),
      [["", "Could not load sample policies"]],
      ""
    );

    $("gaps").innerHTML =
      "<li>Policy disclosures could not be loaded.</li>";

    setStatus(
      "Couldn't connect to ClearCue. Make sure the backend is running, then refresh.",
      true
    );

    console.error("ClearCue initialization failed:", error);
  }
}

function setupMobileNavigation() {
  const button = $("mobile-menu");
  const nav = document.querySelector(".nav-links");

  if (!button || !nav) return;

  button.addEventListener("click", () => {
    const isOpen = nav.classList.toggle("is-open");

    button.setAttribute("aria-expanded", String(isOpen));
    button.setAttribute(
      "aria-label",
      isOpen ? "Close navigation" : "Open navigation"
    );
  });

  nav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      nav.classList.remove("is-open");
      button.setAttribute("aria-expanded", "false");
      button.setAttribute("aria-label", "Open navigation");
    });
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      nav.classList.remove("is-open");
      button.setAttribute("aria-expanded", "false");
    }
  });
}

function setupTopicCards() {
  document.querySelectorAll("[data-question]").forEach((card) => {
    card.addEventListener("click", () => {
      $("question").value = card.dataset.question;

      $("assistant").scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
        block: "start",
      });

      $("question").focus({ preventScroll: true });
    });
  });
}

function setupQuestionShortcuts() {
  $("question").addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      ask();
    }
  });
}

async function loadGaps() {
  const policyId = $("policy").value;

  if (!policyId || $("paste").value.trim()) {
    $("gaps").innerHTML =
      "<li>Gap checks are shown for selected sample policies.</li>";
    return;
  }

  $("gaps").innerHTML = "<li>Checking policy disclosures…</li>";

  try {
    const gaps = await getJSON(API.gaps(policyId));

    if (!Array.isArray(gaps) || gaps.length === 0) {
      $("gaps").innerHTML =
        "<li>No disclosure checks are available for this policy.</li>";
      return;
    }

    $("gaps").innerHTML = gaps.map((gap) => {
      const mentioned = gap.status === "mentioned";

      return `
        <li>
          <span>${esc(gap.label)}</span>
          <span class="${mentioned ? "mn" : "nf"}">
            ${mentioned ? "mentioned" : "not found"}
          </span>
        </li>
      `;
    }).join("");
  } catch (error) {
    $("gaps").innerHTML =
      `<li>${esc(error.message || "Couldn't check the disclosures.")}</li>`;
  }
}

function stopRecordingTracks() {
  if (recordingStream) {
    recordingStream.getTracks().forEach((track) => track.stop());
    recordingStream = null;
  }
}

function resetMicButton() {
  const button = $("mic");

  button.setAttribute("aria-pressed", "false");
  button.innerHTML = `
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="9" y="3" width="6" height="12" rx="3"
        stroke="currentColor" stroke-width="1.8"/>
      <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3m-4 0h8"
        stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
    </svg>
    <span>Speak</span>
  `;
}

async function toggleMic() {
  if (isRecording && recorder && recorder.state === "recording") {
    recorder.stop();
    return;
  }

  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    setStatus(
      "Voice recording isn't supported in this browser. You can type your question instead.",
      true
    );
    return;
  }

  try {
    recordingStream = await navigator.mediaDevices.getUserMedia({
      audio: true,
    });

    const mimeCandidates = [
      "audio/webm;codecs=opus",
      "audio/webm",
      "audio/mp4",
    ];

    const mimeType = mimeCandidates.find((type) =>
      MediaRecorder.isTypeSupported(type)
    );

    recorder = mimeType
      ? new MediaRecorder(recordingStream, { mimeType })
      : new MediaRecorder(recordingStream);

    chunks = [];
    isRecording = true;

    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        chunks.push(event.data);
      }
    };

    recorder.onerror = () => {
      isRecording = false;
      stopRecordingTracks();
      resetMicButton();

      setStatus(
        "Recording failed. Please try again or type your question.",
        true
      );
    };

    recorder.onstop = async () => {
      isRecording = false;
      stopRecordingTracks();
      resetMicButton();

      const audioBlob = new Blob(chunks, {
        type: recorder.mimeType || "audio/webm",
      });

      if (!audioBlob.size) {
        setStatus(
          "No audio was recorded. Please try speaking again.",
          true
        );
        return;
      }

      setStatus("Transcribing your question…");

      const formData = new FormData();
      const extension = audioBlob.type.includes("mp4") ? "m4a" : "webm";

      formData.append("audio", audioBlob, `question.${extension}`);
      formData.append("language", $("qlang").value);

      try {
        const result = await getJSON(API.transcribe, {
          method: "POST",
          body: formData,
        });

        if (!result.text || !result.text.trim()) {
          setStatus(
            "We couldn't make out that recording. Try again or type your question.",
            true
          );
          return;
        }

        $("question").value = result.text;

        setStatus(
          "Transcript ready. Check it, then ask ClearCue."
        );

        $("question").focus();
      } catch (error) {
        setStatus(
          error.message || "Transcription failed. Please try again.",
          true
        );
      }
    };

    recorder.start();

    $("mic").setAttribute("aria-pressed", "true");
    $("mic").innerHTML = `
      <span class="recording-indicator" aria-hidden="true">●</span>
      <span>Stop</span>
    `;

    setStatus("Listening… Press Stop when you're finished.");
  } catch (error) {
    stopRecordingTracks();
    resetMicButton();

    setStatus(
      error.name === "NotAllowedError"
        ? "Microphone access was denied. Allow it in your browser settings, or type your question."
        : "Couldn't start the microphone. Try again or type your question.",
      true
    );
  }
}

function highlight(clauseText, quote) {
  const text = String(clauseText ?? "");
  const evidenceQuote = String(quote ?? "");

  if (!evidenceQuote) return esc(text);

  const index = text.toLowerCase().indexOf(evidenceQuote.toLowerCase());

  if (index < 0) return esc(text);

  return (
    esc(text.slice(0, index)) +
    "<mark>" +
    esc(text.slice(index, index + evidenceQuote.length)) +
    "</mark>" +
    esc(text.slice(index + evidenceQuote.length))
  );
}

async function ask(suggestedQuestion) {
  const question = String(
    suggestedQuestion || $("question").value
  ).trim();

  if (!question) {
    setStatus("Type or speak a question first.");
    $("question").focus();
    return;
  }

  if (suggestedQuestion) {
    $("question").value = suggestedQuestion;
  }

  const pastedPolicy = $("paste").value.trim();
  const selectedPolicy = $("policy").value;

  if (!pastedPolicy && !selectedPolicy) {
    showError(
      "Select a sample policy or paste policy text before asking."
    );
    return;
  }

  setButtonLoading(true);
  $("empty").hidden = true;
  $("result").hidden = true;

  setStatus("Finding the relevant policy passages…");

  const requestBody = {
    question,
    answer_lang: $("alang").value,
    policy_id: pastedPolicy ? null : selectedPolicy,
    policy_text: pastedPolicy || null,
  };

  try {
    const data = await getJSON(API.ask, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(requestBody),
    });

    render(data);

    setStatus("Answer ready. Check the original evidence below.");

    if (pastedPolicy) {
      $("gaps").innerHTML =
        "<li>Disclosure gap checks are available for selected sample policies.</li>";
    }
  } catch (error) {
    showError(
      error.message ||
      "Something went wrong. Please try again in a moment."
    );

    setStatus("We couldn't complete that question.", true);
  } finally {
    setButtonLoading(false);
  }
}


function render(data) {
  $("empty").hidden = true;
  $("result").hidden = false;

  const verdict =
    VERDICT[data.verdict] || "Review the policy evidence";

  const evidence = Array.isArray(data.evidence) ? data.evidence : [];
  const warnings = Array.isArray(data.warnings) ? data.warnings : [];
  const followUps = Array.isArray(data.follow_ups)
    ? data.follow_ups
    : [];

  const evidenceHtml = evidence.map((item) => {
    const clauseText = String(item.clause_text ?? "");
    const quote = String(item.quote ?? "");
    const verified = item.verified === true;

    return `
      <blockquote>
        ${highlight(clauseText, quote)}
        <div class="meta">
          <span class="${verified ? "badge-ok" : ""}">
            ${
              verified
                ? "✓ Evidence verified by backend"
                : "Evidence status: not verified"
            }
          </span>
          ${
            item.section
              ? `<span>Section: ${esc(item.section)}</span>`
              : ""
          }
          ${
            item.clause_id
              ? `<span>Clause ${esc(item.clause_id)}</span>`
              : ""
          }
        </div>
      </blockquote>
    `;
  }).join("");

  const warningHtml = warnings.length
    ? `<div class="warns">${warnings.map(esc).join("<br>")}</div>`
    : "";

  const followUpHtml = followUps.length
    ? `
      <div class="followups" aria-label="Suggested follow-up questions">
        ${followUps.map((followUp, index) => `
          <button type="button" data-followup-index="${index}">
            ${esc(followUp)}
          </button>
        `).join("")}
      </div>
    `
    : "";

  $("result").innerHTML = `
    <span class="verdict v-${esc(data.verdict)}">
      ${esc(verdict)}
    </span>

    <p class="explain">
      ${esc(data.explanation || "No explanation was returned.")}
    </p>

    ${
      data.why_it_matters
        ? `<p class="why">${esc(data.why_it_matters)}</p>`
        : ""
    }

    ${
      evidenceHtml
        ? `<div class="evidence">
             <h3>THE ORIGINAL WORDS</h3>
             ${evidenceHtml}
           </div>`
        : `<p class="why">
             No supporting passage was returned.
             Treat this answer as unverified.
           </p>`
    }

    ${warningHtml}
    ${followUpHtml}
  `;

  $("result")
    .querySelectorAll("[data-followup-index]")
    .forEach((button) => {
      button.addEventListener("click", () => {
        const index = Number(button.dataset.followupIndex);
        if (followUps[index]) ask(followUps[index]);
      });
    });
}

init();
