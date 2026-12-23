import { beforeEach, expect, test } from "bun:test";
import { availableUpdate, checkForUpdate, isNewer } from "../extension/engine/updates.js";

let requests = 0;
let answer;
beforeEach(() => {
  const stored = new Map();
  globalThis.localStorage = { getItem: (key) => stored.get(key) ?? null, setItem: (key, value) => stored.set(key, String(value)) };
  requests = 0;
  answer = () => Response.json({ version: "0.6.0" });
  globalThis.fetch = async (url) => {
    if (String(url).startsWith("file:")) return Response.json({ version: "0.5.0" }); // its own manifest
    requests++;
    return answer();
  };
});

test("compares versions by number, not by text", () => {
  expect(isNewer("0.10.0", "0.9.0")).toBe(true);
  expect(isNewer("1.0.0", "0.9.9")).toBe(true);
  expect(isNewer("0.5.0", "0.5.0")).toBe(false);
  expect(isNewer("0.4.9", "0.5.0")).toBe(false);
  expect(isNewer("<b>9.0.0</b>", "0.5.0")).toBe(false);
});

test("finds a newer version and asks once a day", async () => {
  await checkForUpdate();
  await checkForUpdate();
  expect(requests).toBe(1);
  expect(await availableUpdate()).toBe("0.6.0");
  localStorage.setItem("update-checked", Date.now() - 25 * 60 * 60 * 1000);
  await checkForUpdate();
  expect(requests).toBe(2);
});

test("says nothing when up to date, offline or with a strange answer", async () => {
  for (const reply of [() => Response.json({ version: "0.5.0" }), () => { throw new Error("offline"); }, () => new Response("no", { status: 404 }), () => new Response("not json"), () => Response.json({})]) {
    localStorage.setItem("update-checked", 0);
    answer = reply;
    await checkForUpdate();
    expect(await availableUpdate()).toBe(null);
  }
});
