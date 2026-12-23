import { expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { DEFAULT_MODEL, MODELS } from "../extension/engine/models.js";

test("every model has a name, its flags and its feature extractor", async () => {
  const node = () => ({ setAttribute() {}, append() {} });
  Object.defineProperty(globalThis, "navigator", { value: { language: "es-ES" }, configurable: true });
  globalThis.document = { createElementNS: node };
  await import("../extension/strings.js?models");
  await import("../extension/flags.js");
  expect(Object.keys(kikigakiStrings.models).sort()).toEqual(Object.keys(MODELS).sort());
  for (const { languages, features } of Object.values(MODELS)) {
    expect(languages.length).toBeGreaterThan(0);
    for (const language of languages) expect(() => createKikigakiFlag(language)).not.toThrow();
    expect(existsSync(new URL(`../extension/vendor/onnx-asr/${features}`, import.meta.url))).toBe(true);
  }
});

test("every download is pinned to a revision and a hash, in its own folder", () => {
  for (const { base, files } of Object.values(MODELS)) {
    expect(base).toMatch(/^https:\/\/huggingface\.co\/[\w.-]+\/[\w.-]+\/resolve\/[0-9a-f]{40}\/$/);
    for (const { size, sha256 } of Object.values(files)) {
      expect(size).toBeGreaterThan(0);
      expect(sha256).toMatch(/^[0-9a-f]{64}$/);
    }
  }
  expect(new Set(Object.values(MODELS).map(({ folder }) => folder)).size).toBe(Object.keys(MODELS).length);
});

test("who already had a model keeps it", () => {
  expect(DEFAULT_MODEL).toBe("european");
  expect(MODELS.european.folder).toBe("parakeet-tdt-0.6b-v3");
});
