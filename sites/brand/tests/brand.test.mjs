import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
const hocon = await readFile(new URL("../voxvow_brand.hocon", import.meta.url), "utf8");
const manifest = JSON.parse(await readFile(new URL("../agent-manifest.json", import.meta.url), "utf8"));
const network = JSON.parse(await readFile(new URL("../voxvow_brand.network.json", import.meta.url), "utf8"));
test("front man is voxvow_brand_assistant", () => {
  assert.equal(manifest.networks[0].front_man, "voxvow_brand_assistant");
  assert.ok(hocon.includes('"name": "voxvow_brand_assistant"'));
});
test("partner tool is the full creator network URL", () => {
  assert.ok(hocon.includes("https://voxvow.github.io/voxvow_creator"));
});
test("allowed_peers exact creator origin", () => {
  assert.deepEqual(manifest.allowed_peers, ["https://voxvow.github.io"]);
});
test("manifest sample_queries match the generated network", () => {
  assert.deepEqual(manifest.networks[0].sample_queries, network.metadata.sample_queries);
});
test("no TODO placeholders remain", () => {
  assert.ok(!hocon.includes("TODO"));
});
test("brand read action is read-only", async () => {
  const src = await readFile(new URL("../site-actions.js", import.meta.url), "utf8");
  assert.ok(src.includes('effect: "read"'));
  assert.ok(!src.includes('effect: "irreversible"'));
});
