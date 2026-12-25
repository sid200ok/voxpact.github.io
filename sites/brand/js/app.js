// Page module. Guards DOM so it is safe to import in Node/bridge.
import { CAMPAIGNS, readBrandState } from "./brand-data.js";
const state = { version: 1 };
export const App = {
  page: {
    readState: () => ({ ...readBrandState(), version: state.version }),
    catalogIds: () => CAMPAIGNS.map((c) => c.id),
  },
};
if (typeof document !== "undefined" && document.getElementById("campaign-list")) {
  const list = document.getElementById("campaign-list");
  for (const c of CAMPAIGNS) {
    const li = document.createElement("li");
    li.textContent = `${c.title} — budget ${c.budget}, slots ${c.slots}`;
    list.appendChild(li);
  }
}
