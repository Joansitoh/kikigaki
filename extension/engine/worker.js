// Runs transcriptions one at a time and keeps the model loaded.
import { hasModel, downloadModel, readModel, MODEL_BYTES } from "./model-store.js";
import { createParakeet } from "./parakeet.js";
import { PADDING_SECONDS, SAMPLE_RATE, splitAudio } from "./split.js";

let engine = null; // promise of the loaded model
let queue = Promise.resolve();
const cancelled = new Set();

async function transcribe({ job, samples, allowDownload }) {
  const send = (message) => postMessage({ job, ...message });
  try {
    if (cancelled.has(job)) return;
    if (!engine) {
      if (!(await hasModel())) {
        if (!allowDownload) return send({ type: "need-model", bytes: MODEL_BYTES });
        await downloadModel((received) => send({ type: "download", received, total: MODEL_BYTES }));
      }
      send({ type: "loading" });
      engine = readModel().then(createParakeet);
      engine.catch(() => { engine = null; });
    }
    const { run } = await engine;
    const parts = splitAudio(samples);
    const duration = samples.length / SAMPLE_RATE;
    const words = [];
    for (const [i, part] of parts.entries()) {
      if (cancelled.has(job)) return;
      send({ type: "progress", done: i, total: parts.length, words, duration });
      for (const { text, time } of await run(part.samples)) {
        words.push({ text, time: Math.max(0, part.start + time - PADDING_SECONDS) });
      }
    }
    send({ type: "done", words, duration });
  } catch (err) {
    // No details about the audio or the text.
    send({ type: "error", code: err?.code ?? "engine", detail: String(err?.message ?? err).slice(0, 200) });
  } finally {
    cancelled.delete(job);
  }
}

self.onmessage = ({ data }) => {
  if (data.type === "cancel") cancelled.add(data.job);
  if (data.type === "transcribe") queue = queue.then(() => transcribe(data));
};
