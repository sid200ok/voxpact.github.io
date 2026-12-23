import assert from "node:assert/strict";
import test from "node:test";
import { createVoiceKit, LANGS } from "../src/index.js";

function makeDoc() {
  const nodes = new Map();
  const body = {
    children: [],
    appendChild(n) { this.children.push(n); nodes.set(n.id, n); },
  };
  return {
    body,
    getElementById: (id) => nodes.get(id) || null,
    createElement: () => ({
      id: "", attrs: {}, style: {}, textContent: "",
      setAttribute(k, v) { this.attrs[k] = v; },
      getAttribute(k) { return this.attrs[k]; },
    }),
  };
}

test("module exposes the approved API", () => {
  const kit = createVoiceKit({ document: makeDoc() });
  for (const m of ["announce", "startListening", "stopListening", "isListening", "speak", "cancel", "isSpeaking", "bindInput"]) {
    assert.equal(typeof kit[m], "function", m);
  }
  assert.deepEqual(kit.langs, LANGS);
});

test("announce reuses a single live region (no duplicate)", () => {
  const doc = makeDoc();
  const kit = createVoiceKit({ document: doc });
  kit.announce("one");
  kit.announce("two");
  assert.equal(doc.body.children.length, 1);
  assert.equal(doc.body.children[0].textContent, "two");
});

test("bindInput fills value and never confirms", () => {
  const kit = createVoiceKit({ document: makeDoc() });
  let clicked = false;
  const input = { value: "", dispatchEvent() { return true; }, click() { clicked = true; } };
  kit.bindInput(input, "namaste");
  assert.equal(input.value, "namaste");
  assert.equal(clicked, false);
});

test("STT unavailable -> typing fallback error, no crash", () => {
  const kit = createVoiceKit({ document: makeDoc() });
  let err = null;
  const ok = kit.startListening({ onError: (e) => { err = e; } });
  assert.equal(ok, false);
  assert.ok(err);
});

test("TTS unavailable -> returns false, no crash", () => {
  const kit = createVoiceKit({ document: makeDoc() });
  assert.equal(kit.speak("hello"), false);
});
