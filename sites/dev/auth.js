// Demo-only auth gate for the developer console. NOT real security (static hosting).
const STORE_KEY = "voxvow.dev.demoAuth";
const enc = new TextEncoder();
async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", enc.encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
function load(store) { try { return JSON.parse(store.getItem(STORE_KEY)) || null; } catch { return null; } }
function save(store, rec) { store.setItem(STORE_KEY, JSON.stringify(rec)); }
export async function ensureSeeded(store) {
  let rec = load(store);
  if (!rec) { rec = { user: "admin", hash: await sha256("admin123"), mustChange: true }; save(store, rec); }
  return rec;
}
export async function login(store, user, password) {
  const rec = await ensureSeeded(store);
  if (user !== rec.user) return { ok: false, reason: "Unknown user" };
  if ((await sha256(password)) !== rec.hash) return { ok: false, reason: "Wrong password" };
  return { ok: true, mustChange: rec.mustChange };
}
export async function changePassword(store, oldPassword, newPassword) {
  const rec = await ensureSeeded(store);
  if ((await sha256(oldPassword)) !== rec.hash) return { ok: false, reason: "Wrong current password" };
  if (!newPassword || newPassword.length < 8) return { ok: false, reason: "New password must be at least 8 characters" };
  if (newPassword === oldPassword) return { ok: false, reason: "New password must differ" };
  save(store, { user: rec.user, hash: await sha256(newPassword), mustChange: false });
  return { ok: true };
}
export function getRecord(store) { return load(store); }
