// Pure data module (no DOM). Safe to import from the bridge and from Node tests.
export const CAMPAIGNS = [
  { id: "launch", title: "Product launch collab", budget: 1500, slots: 2 },
  { id: "review", title: "Review + shout-out", budget: 600, slots: 3 },
];
export function readBrandState() {
  return { ok: true, campaigns: CAMPAIGNS, version: 1 };
}
