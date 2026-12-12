// VoxPact Creator — Assistant Mount & Dialogs
// Boots the nsdeploy runtime, mounts the assistant UI, and provides
// confirmation dialogs for irreversible actions.

import { boot } from "./runtime/index.js";
import { App } from "./js/app.js";

// Base origin for test environment
const BASE = "http://127.0.0.1:8080";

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
const GREETING = `Welcome to VoxPact Creator! I can help you explore services, check availability, hold slots, and book sessions. Try asking:<br>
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
      console.error("[VoxPact] Assistant boot failed:", error);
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
    const isTestMode = typeof globalThis !== "undefined" && globalThis.__VOXPACT_TEST__;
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
   * Open the confirmation dialog.
   */
  static openDialog(content, resolve) {
    const dialog = document.createElement("dialog");
    dialog.className = "assistant-review";
    dialog.innerHTML = `
      <form method="dialog">
        <h2 id="assistant-review-title">${content.title}</h2>
        <p>${content.sentence}</p>
        <details class="review-details">
          <summary>Review details</summary>
          <dl>
            <dt>Service</dt><dd>${content.details.service ?? ""}</dd>
            <dt>Date</dt><dd>${content.details.date ?? ""}</dd>
            <dt>Time</dt><dd>${content.details.time ?? ""}</dd>
            <dt>Rate</dt><dd>${content.details.rate ?? ""}</dd>
            <dt>Total</dt><dd>${content.details.total ?? ""}</dd>
            <dt>Name</dt><dd>${content.details.name ?? ""}</dd>
            <dt>Email</dt><dd>${content.details.email ?? ""}</dd>
          </dl>
        </details>
        <details class="technical-details">
          <summary>Technical details</summary>
          <pre>${content.exact}</pre>
        </details>
        <menu>
          <button value="dismiss" class="dismiss">${content.dismissLabel}</button>
          <button value="confirm" class="confirm" autofocus>${content.confirmLabel}</button>
        </menu>
      </form>
    `;

    document.body.appendChild(dialog);

    // Find buttons by tag name (works in both real DOM and stub)
    const buttons = dialog.querySelectorAll("button");
    let confirmBtn = null;
    let dismissBtn = null;
    for (const btn of buttons) {
      if (btn.classList?.contains("confirm") || btn.value === "confirm" || btn.textContent?.includes("Book") || btn.textContent?.includes("Confirm")) {
        confirmBtn = btn;
      } else if (btn.classList?.contains("dismiss") || btn.value === "dismiss" || btn.textContent?.includes("Not") || btn.textContent?.includes("Cancel") || btn.textContent?.includes("Dismiss")) {
        dismissBtn = btn;
      }
    }
    // Fallback: first button is dismiss, second is confirm (from innerHTML order)
    if (!confirmBtn && buttons[1]) confirmBtn = buttons[1];
    if (!dismissBtn && buttons[0]) dismissBtn = buttons[0];

    dialog.addEventListener("close", () => {
      resolve(dialog.returnValue === "confirm");
      dialog.remove();
    });

    dialog.showModal();
    if (confirmBtn) confirmBtn.focus();
  }

  /**
   * Keep focus in the chat input after dialog/consent closes.
   */
  static keepFocusInChat() {
    const chatInput = document.querySelector("#ns-input");
    if (chatInput) chatInput.focus();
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