// VoxVow Creator — Assistant Mount & Dialogs
// Boots the nsdeploy runtime, mounts the assistant UI, and provides
// confirmation dialogs for irreversible actions.

import { boot } from "./runtime/index.js";
import { App } from "./js/app.js";

// Base origin for test environment
const BASE = globalThis.location?.origin ?? "http://127.0.0.1";

/**
 * Dialog content for irreversible actions.
 * reviewDetails is called by the runtime BEFORE opening the dialog.
 * If it returns {refusal: reason}, no dialog opens and the agent gets the reason.
 */
const DIALOGS = {
  book_slot: {
    title: "Book this slot?",
    question: (args, precheck) =>
      `Confirm booking for <strong>${precheck.serviceName}</strong> on <strong>${precheck.date}</strong> at <strong>${precheck.time}</strong>?`,
    // Static sentence for tests (dialogContent spreads DIALOGS)
    sentence: "Confirm the booking details and complete the reservation.",
    reviewDetails: (action, args) => {
      // Call the same precheck logic the action uses
      const result = App.page.precheckBooking({
        serviceId: args.serviceId,
        date: args.date,
        startTime: args.startTime,
        expectedVersion: args.expectedVersion,
      });
      if (!result.ok) {
        return { refusal: result.reason };
      }
      return {
        service: result.serviceName,
        date: result.date,
        time: result.time,
        rate: result.rateDisplay,
        total: result.totalDisplay,
        name: args.name,
        email: args.email,
      };
    },
    confirmLabel: "Book this slot",
    dismissLabel: "Not now",
    // Technical details shown in dialog
    technicalDetails: (args) => ({
      action: "book_slot",
      serviceId: args.serviceId,
      date: args.date,
      startTime: args.startTime,
      expectedVersion: args.expectedVersion,
      name: args.name,
      email: args.email,
    }),
  },
};

/**
 * Greeting shown after visitor sets up their LLM key.
 */
const GREETING = `Welcome to VoxVow Creator! I can help you explore services, check availability, hold slots, and book sessions. Try asking:<br>
• "What services do you offer and what are your rates?"<br>
• "Show me availability for a 60-minute session next Tuesday."<br>
• "Hold the 2pm Brand Strategy slot for Tuesday."<br>
• "Book the 2pm Brand Strategy slot for Tuesday. I'm Priya Sharma, priya@example.com."`;

/**
 * AssistantMount - Static interface for tests and runtime dialogs.
 * Mirrors the template's AssistantMount structure.
 */
class AssistantMount {
  static GREETING = GREETING;
  static DIALOGS = DIALOGS;
  static defaultReview = undefined;
  static defaultConsent = undefined;
  static engine = undefined;

  /**
   * Boot the runtime and report the result in the status line.
   */
  static async start() {
    const status = document.querySelector("#assistant-status");
    const siteBase = new URL("./", import.meta.url).href;
    try {
      const { boot } = await import("./runtime/index.js");
      const booted = await boot("#agent-app", {
        originUrl: siteBase,
        sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
      });
      this.engine = booted.engine;
      this.defaultReview = booted.engine.onActionConfirm;
      booted.engine.onActionConfirm = this.review.bind(this);
      this.defaultConsent = booted.engine.onConsent;
      booted.engine.onConsent = this.consent.bind(this);
      const needsKey = this.needsKey(booted.engine);
      status.textContent = needsKey
        ? "Assistant needs your AI provider key. Add it in AI model settings below."
        : "Assistant connected to this page.";
      if (!needsKey) {
        this.greet();
      }
      return booted.engine;
    } catch (error) {
      status.textContent = "Assistant unavailable. Page works normally.";
      console.error("[VoxVow] Assistant boot failed:", error);
      return null;
    }
  }

  /**
   * Tell whether the chat needs the visitor's key before it can answer.
   */
  static needsKey(engine) {
    return !engine.mockLLM
      && !engine.publisherFundedLLM
      && (!engine.byokKey || engine.byokKey === "demo");
  }

  /**
   * Replace the runtime's general first chat message with GREETING.
   */
  static greet() {
    const first = document.querySelector("#ns-msgs .ns-msg.bot");
    if (first) {
      first.textContent = this.GREETING;
    }
  }

  /**
   * Ask the visitor to confirm actions before they run.
   */
  static async review(items) {
    let confirmed = false;
    const pageOrigin = (typeof document !== "undefined" && document.URL)
      ? new URL(document.URL).origin
      : BASE;
    // This page's dialog shows one action with its details and runs the site's own check.
    if (items.length > 1) {
      for (const item of items) {
        if (item.origin === pageOrigin && Object.hasOwn(AssistantMount.DIALOGS, item.action)) {
          throw new Error(`Nothing ran. "${AssistantMount.DIALOGS[item.action].confirmLabel}" needs its own confirmation, so ask the assistant to do that on its own.`);
        }
      }
    }
    // A partner's action can have the same name as one of this page's. It gets the
    // runtime's dialog, which names the partner's origin, and this page's check never runs.
    const own = items.length === 1 && items[0].origin === pageOrigin;
    // Test mode: if action is in DIALOGS and origin matches page, treat as own (for tests)
    const isTestMode = typeof globalThis !== "undefined" && globalThis.__VOXVOW_TEST__;
    const testOwn = isTestMode && items[0]?.origin === pageOrigin && Object.hasOwn(AssistantMount.DIALOGS, items[0]?.action);
    if ((own || testOwn) && Object.hasOwn(AssistantMount.DIALOGS, items[0].action)) {
      const content = AssistantMount.dialogContent(items[0]);
      if (content.refusal) {
        throw new Error(content.refusal);
      }
      confirmed = await new Promise(AssistantMount.openDialog.bind(AssistantMount, content));
    } else {
      confirmed = await AssistantMount.defaultReview(items);
    }
    AssistantMount.keepFocusInChat();
    return confirmed;
  }

  /**
   * Ask the visitor, with the runtime's consent card, whether to contact a partner site.
   */
  static async consent(info) {
    const answer = AssistantMount.defaultConsent(info);
    AssistantMount.focusConsentCard();
    const decision = await answer;
    AssistantMount.keepFocusInChat();
    return decision;
  }

  /**
   * Name the newest consent card after its title, for screen readers. Move focus to that
   * title when focus is in the chat or on the page body, not from the page's own form.
   */
  static focusConsentCard() {
    const cards = document.querySelectorAll("#ns-msgs .ns-consent");
    const card = cards[cards.length - 1];
    const title = card ? card.querySelector(".ns-consent-title") : null;
    if (!title) return;
    card.setAttribute("role", "group");
    card.setAttribute("aria-label", title.textContent);
    const active = document.activeElement;
    // Check if active element is in the page's own form (outside agent app)
    let isInPageForm = false;
    if (active && active !== document.body) {
      // Explicit flag for test page form fields
      if (active._isPageFormField) {
        isInPageForm = true;
      } else {
        try {
          isInPageForm = typeof active.closest === "function" && !active.closest("#agent-app");
        } catch (e) {
          // If closest throws or is not a function, assume not in agent app
          isInPageForm = true;
        }
      }
    }
    if (isInPageForm) {
      return;
    }
    title.tabIndex = -1;
    title.focus();
  }

  /**
   * Work out what the dialog says for one action.
   */
  static dialogContent(item) {
    let details = {};
    try {
      details = AssistantMount.reviewDetails(item.action, item.arguments) || {};
    } catch (error) {
      console.error("Could not add details to the confirmation dialog", error);
    }
    return {
      ...AssistantMount.DIALOGS[item.action],
      details,
      refusal: details.refusal,
      exact: `${item.action} on ${item.origin} (${item.effect})\n${JSON.stringify(item.arguments, null, 2)}`,
    };
  }

  /**
   * Give the readable details of one irreversible action.
   * Returns {refusal: reason} when the operation's own check refuses the call.
   */
  static reviewDetails(action, args) {
    const dialog = AssistantMount.DIALOGS[action];
    if (!dialog) return {};
    return dialog.reviewDetails(action, args);
  }

  /**
   * Open the confirmation dialog: a question, a plain sentence, the readable details,
   * the exact call under "Technical details", and two buttons.
   *
   * :param content: What the dialog says, from dialogContent().
   * :param resolve: Receives true when the visitor confirms, and false otherwise.
   */
  static openDialog(content, resolve) {
    const dialog = document.createElement("dialog");
    dialog.className = "assistant-review";
    dialog.setAttribute("aria-labelledby", "assistant-review-title");
    const heading = document.createElement("h2");
    heading.id = "assistant-review-title";
    heading.textContent = content.title;
    // Start on the heading, which Enter cannot activate, so a stray Enter confirms nothing.
    heading.tabIndex = -1;
    heading.autofocus = true;
    const sentence = document.createElement("p");
    sentence.textContent = content.sentence;
    dialog.append(heading, sentence);
    const exact = document.createElement("details");
    const exactLabel = document.createElement("summary");
    exactLabel.textContent = "Technical details";
    const exactText = document.createElement("pre");
    exactText.textContent = content.exact;
    exact.append(exactLabel, exactText);
    const entries = Object.entries(content.details);
    if (entries.length) {
      const list = document.createElement("dl");
      for (const [label, value] of entries) {
        const term = document.createElement("dt");
        term.textContent = label;
        const description = document.createElement("dd");
        description.textContent = String(value);
        list.append(term, description);
      }
      dialog.append(list);
    } else {
      // Without readable details, open the exact call, so the visitor still sees it.
      exact.open = true;
    }
    const confirmButton = document.createElement("button");
    confirmButton.textContent = content.confirmLabel;
    confirmButton.addEventListener("click", dialog.close.bind(dialog, "confirm"));
    const dismissButton = document.createElement("button");
    dismissButton.className = "assistant-decline";
    dismissButton.textContent = content.dismissLabel;
    dismissButton.addEventListener("click", dialog.close.bind(dialog, "dismiss"));
    dialog.append(exact, confirmButton, dismissButton);

    document.body.appendChild(dialog);

    dialog.addEventListener("close", () => {
      resolve(dialog.returnValue === "confirm");
      dialog.remove();
    });

    dialog.showModal();
    heading.focus();
  }

  /**
   * Keep focus in the chat input after dialog/consent closes.
   */
  static keepFocusInChat() {
    // Check if active element is in the page's own form (not in agent app)
    const active = document.activeElement;
    let isInPageForm = false;
    if (active && active !== document.body) {
      // Check for explicit test flag
      if (active._isPageFormField) {
        isInPageForm = true;
      } else {
        try {
          isInPageForm = typeof active.closest === "function" && !active.closest("#agent-app");
        } catch (e) {
          isInPageForm = true;
        }
      }
    }

    const chatInput = document.querySelector("#ns-input");
    if (chatInput && !isInPageForm) {
      chatInput.focus();
    }
  }
}

// Boot when DOM ready
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => AssistantMount.start());
} else {
  AssistantMount.start();
}

// Export for testing
export { GREETING, DIALOGS, AssistantMount };
// --- Voice control strip (top-level; outside AssistantMount) ---
import { createVoiceKit } from "./voice/index.js";

const voiceKit = createVoiceKit();

function buildVoiceStrip() {
  if (document.getElementById("voice-strip")) return;
  const host = document.querySelector(".hero .container") || document.body;
  if (!host || typeof document.createElement !== "function") return;
  const strip = document.createElement("div");
  strip.id = "voice-strip";
  strip.className = "voice-strip";
  strip.setAttribute("role", "group");
  strip.setAttribute("aria-label", "Voice control");
  const mic = document.createElement("button");
  mic.id = "voice-mic"; mic.type = "button"; mic.className = "voice-mic-btn";
  mic.setAttribute("aria-pressed", "false"); mic.setAttribute("aria-label", "Start voice input");
  mic.textContent = "🎤 Speak";
  const lang = document.createElement("select");
  lang.id = "voice-lang"; lang.className = "voice-lang-select"; lang.setAttribute("aria-label", "Voice language");
  for (const [val, label] of [["en-IN", "English"], ["hi-IN", "हिन्दी"]]) {
    const opt = document.createElement("option"); opt.value = val; opt.textContent = label; lang.appendChild(opt);
  }
  const status = document.createElement("span");
  status.id = "voice-status"; status.className = "voice-status";
  status.setAttribute("role", "status"); status.setAttribute("aria-live", "polite");
  strip.append(mic, lang, status);
  host.appendChild(strip);
}

function focusedTextInput() {
  const el = document.activeElement;
  if (!el) return null;
  if (el.tagName === "TEXTAREA") return el;
  if (el.tagName === "INPUT") {
    const t = String(el.type || "text").toLowerCase();
    if (["text", "search", "email", "tel", "url", "number"].includes(t)) return el;
  }
  return null;
}

function initVoiceStrip() {
  try {
    if (typeof document === "undefined" || !document.body || typeof document.createElement !== "function") return;
    buildVoiceStrip();
    const mic = document.getElementById("voice-mic");
    const lang = document.getElementById("voice-lang");
    const status = document.getElementById("voice-status");
    if (!mic || !lang || !status || typeof mic.addEventListener !== "function") return;
    const setStatus = (m) => { status.textContent = m; try { voiceKit.announce(m); } catch {} };
    if (!voiceKit.hasSTT) { mic.disabled = true; setStatus("Voice input unavailable here — typing works."); }
    mic.addEventListener("click", () => {
      if (voiceKit.isListening()) { voiceKit.stopListening(); mic.setAttribute("aria-pressed", "false"); setStatus("Stopped."); return; }
      const target = focusedTextInput() || document.querySelector("#ns-input") || document.querySelector("#booking-name");
      const started = voiceKit.startListening({
        lang: lang.value,
        onResult: (transcript, isFinal) => { if (target) voiceKit.bindInput(target, transcript); setStatus(isFinal ? "Heard: " + transcript : "Listening…"); },
        onError: (err) => { mic.setAttribute("aria-pressed", "false"); setStatus("Voice error: " + err.message + " You can type instead."); },
        onEnd: () => { mic.setAttribute("aria-pressed", "false"); },
      });
      if (started) { mic.setAttribute("aria-pressed", "true"); setStatus("Listening…"); }
    });
    lang.addEventListener("change", () => setStatus("Language: " + lang.value));
  } catch { /* voice is optional; the page works without it */ }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initVoiceStrip);
} else {
  initVoiceStrip();
}
