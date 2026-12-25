import { App } from "./js/app.js";
export function registerActions({ register }) {
  register({
    name: "get_brand_state",
    description: "Read the brand campaign list, budgets and open slots. Call before answering about campaigns.",
    effect: "read",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    execute: async () => App.page.readState(),
  });
}
