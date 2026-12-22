// Creates the hidden document that transcribes. It never sees audio or text.

let creating = null;

async function ensureEngine() {
  if (creating) return creating;
  if (await chrome.offscreen.hasDocument()) return;
  creating ??= chrome.offscreen.createDocument({
    url: "engine/offscreen.html",
    reasons: ["WORKERS"],
    justification: "Transcribe voice notes on this PC.",
  });
  try {
    await creating;
  } finally {
    creating = null;
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== "ensure-engine") return;
  (async () => {
    try {
      await ensureEngine();
      sendResponse({ ok: true });
    } catch (err) {
      sendResponse({ ok: false, error: String(err) });
    }
  })();
  return true;
});
