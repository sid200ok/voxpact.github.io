import { boot } from "./runtime/index.js";
export const GREETING = "I can list our campaign offers and budgets, and connect you to the creator to book a slot.";
export const DIALOGS = {};
if (typeof window !== "undefined") {
  const siteBase = new URL("./", import.meta.url).href;
  boot("#agent-app", { originUrl: siteBase, sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href })
    .catch((e) => { const s = document.getElementById("assistant-status"); if (s) s.textContent = "Assistant unavailable. Page works normally."; console.error("[VoxVow Brand] boot failed:", e); });
}
