// Finds out whether there is a newer version, at most once a day and only when
// something is transcribed. It reads the manifest in main, which is what CI
// publishes: GitHub's API only allows 60 requests an hour per network. It sends
// nothing about the user, the audio or the text.
const MANIFEST = "https://raw.githubusercontent.com/Joansitoh/kikigaki/main/extension/manifest.json";
// chrome.runtime.getManifest doesn't exist in the hidden document.
const OWN_MANIFEST = new URL("../manifest.json", import.meta.url);
const DAY_MS = 24 * 60 * 60 * 1000;
const VERSION = /^\d+\.\d+\.\d+$/;

export function isNewer(version, installed) {
  if (!VERSION.test(version)) return false;
  const [a, b] = [version, installed].map((text) => text.split(".").map(Number));
  const i = a.findIndex((number, at) => number !== b[at]);
  return i >= 0 && a[i] > b[i];
}

export async function checkForUpdate() {
  const elapsed = Date.now() - Number(localStorage.getItem("update-checked"));
  if (elapsed >= 0 && elapsed < DAY_MS) return;
  localStorage.setItem("update-checked", Date.now());
  try {
    const response = await fetch(MANIFEST, { credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store" });
    if (response.ok) localStorage.setItem("latest-version", (await response.json()).version);
  } catch {
    // Without a connection, it tries again tomorrow.
  }
}

// The newer version found by the last check, or null.
export async function availableUpdate() {
  const latest = localStorage.getItem("latest-version") ?? "";
  const { version } = await (await fetch(OWN_MANIFEST)).json();
  return isNewer(latest, version) ? latest : null;
}
