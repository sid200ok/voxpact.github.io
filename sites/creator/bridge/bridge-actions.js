// Shares ONLY a public read with other sites. book_slot stays creator-page-only.
export function registerActions({ register }) {
  register({
    name: "get_creator_state",
    description: "Read public creator services, rates and availability.",
    effect: "read",
    availability: "bridge",
    callerOrigins: ["*"],
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    execute: async () => {
      try {
        // In the creator page DOM, use the live page state.
        if (typeof document !== "undefined" && document.getElementById("services-grid")) {
          const { App } = await import("../js/app.js");
          return App.page.readState();
        }
        // In the bridge iframe (no creator DOM), read the pure data module.
        const data = await import("../js/creator-data.js");
        const services = data.SERVICES || data.services || data.default || [];
        return { ok: true, services, note: "public catalog" };
      } catch (e) {
        return { ok: false, reason: String((e && e.message) || e) };
      }
    },
  });
}
