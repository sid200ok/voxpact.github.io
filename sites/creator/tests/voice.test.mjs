import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { createVoiceKit } from "../voice/index.js";

test("site.js wires the kit via createVoiceKit from ./voice/index.js", async () => {
  const src = await readFile(new URL("../site.js", import.meta.url), "utf8");
  assert.ok(src.includes('from "./voice/index.js"'), "voice import missing");
  assert.ok(src.includes("createVoiceKit"), "createVoiceKit not used");
});

test("voice wiring never auto-confirms (no confirm click, no synthetic Enter)", async () => {
  const src = await readFile(new URL("../site.js", import.meta.url), "utf8");
  assert.ok(!/confirmButton\.click\(/.test(src), "must not click confirm");
  assert.ok(!/KeyboardEvent\(\s*["']Enter/.test(src), "must not synthesize Enter");
});

test("bindInput fills the input and never confirms", () => {
  const kit = createVoiceKit({ document: null });
  let clicked = false;
  const input = { value: "", dispatchEvent() { return true; }, click() { clicked = true; } };
  kit.bindInput(input, "book tomorrow at 2pm");
  assert.equal(input.value, "book tomorrow at 2pm");
  assert.equal(clicked, false);
});

test("STT unavailable -> typing fallback, no crash", () => {
  const kit = createVoiceKit({ document: null });
  let err = null;
  assert.equal(kit.startListening({ onError: (e) => { err = e; } }), false);
  assert.ok(err);
});
