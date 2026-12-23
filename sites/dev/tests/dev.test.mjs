import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { ensureSeeded, login, changePassword, getRecord } from "../auth.js";
function makeStore(){ const m=new Map(); return { getItem:(k)=>m.has(k)?m.get(k):null, setItem:(k,v)=>m.set(k,String(v)), _dump:()=>[...m.values()].join("\n") }; }
test("seeds admin with mustChange and a hash, never plaintext", async () => {
  const s=makeStore(); const rec=await ensureSeeded(s);
  assert.equal(rec.user,"admin"); assert.equal(rec.mustChange,true);
  assert.ok(!s._dump().includes("admin123")); assert.match(rec.hash,/^[0-9a-f]{64}$/);
});
test("login rejects wrong password and unknown user", async () => {
  const s=makeStore(); await ensureSeeded(s);
  assert.equal((await login(s,"admin","wrong")).ok,false);
  assert.equal((await login(s,"root","admin123")).ok,false);
});
test("correct login reports mustChange", async () => {
  const s=makeStore(); await ensureSeeded(s);
  const r=await login(s,"admin","admin123"); assert.equal(r.ok,true); assert.equal(r.mustChange,true);
});
test("changePassword enforces rules and stores hash not plaintext", async () => {
  const s=makeStore(); await ensureSeeded(s);
  assert.equal((await changePassword(s,"bad","newpass123")).ok,false);
  assert.equal((await changePassword(s,"admin123","short")).ok,false);
  assert.equal((await changePassword(s,"admin123","admin123")).ok,false);
  const ok=await changePassword(s,"admin123","newpass123"); assert.equal(ok.ok,true);
  assert.equal(getRecord(s).mustChange,false);
  assert.ok(!s._dump().includes("newpass123")); assert.ok(!s._dump().includes("admin123"));
  assert.equal((await login(s,"admin","newpass123")).ok,true);
});
test("console HTML has the demo banner and the four tabs", async () => {
  const html=await readFile(new URL("../index.html",import.meta.url),"utf8");
  assert.ok(html.includes("Demo only - not real security"));
  for(const t of ["agent-network","actions","logs","settings"]) assert.ok(html.includes(`data-tab="${t}"`));
});
