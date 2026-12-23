// Runs transcriptions one at a time and keeps the last model used loaded.
import { hasModel, downloadModel, readModel, modelBytes } from "./model-store.js";
import { MODELS } from "./models.js";
import { PADDING_SECONDS, SAMPLE_RATE, splitAudio } from "./split.js";
import { createTransducer } from "./transducer.js";

let engine = null; // promise of the loaded model
let loaded = null; // which one it is
let queue = Promise.resolve();
const cancelled = new Set();
const downloads = new Map(); // model -> { done, listeners }

// Two requests for the same model share one download.
function download(model, onProgress) {
  if (!downloads.has(model)) {
    const listeners = new Set();
    const done = downloadModel(model, (received) => {
      for (const listener of listeners) listener({ type: "download", received, total: modelBytes(model) });
    }).finally(() => downloads.delete(model));
    downloads.set(model, { done, listeners });
  }
  downloads.get(model).listeners.add(onProgress);
  return downloads.get(model).done;
}

async function transcribe({ job, model, samples, allowDownload }) {
  const send = (message) => postMessage({ job, ...message });
  try {
    if (cancelled.has(job)) return;
    if (!engine || loaded !== model) {
      if (!(await hasModel(model))) {
        if (!allowDownload) return send({ type: "need-model" });
        await download(model, send);
      }
      send({ type: "loading" });
      // Only one fits comfortably in memory.
      const previous = engine;
      engine = null;
      await (await previous)?.release();
      loaded = model;
      engine = readModel(model).then((files) => createTransducer(files, MODELS[model]));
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
    send({ type: "done", words, duration, model });
  } catch (err) {
    // No details about the audio or the text.
    send({ type: "error", code: err?.code ?? "engine", detail: String(err?.message ?? err).slice(0, 200) });
  } finally {
    cancelled.delete(job);
  }
}

// From the settings, without a note. It doesn't wait for the transcriptions.
async function downloadOnly({ job, model }) {
  const send = (message) => postMessage({ job, ...message });
  try {
    if (!(await hasModel(model))) await download(model, send);
    send({ type: "downloaded" });
  } catch (err) {
    send({ type: "error", code: err?.code ?? "download" });
  }
}

self.onmessage = ({ data }) => {
  if (data.type === "cancel") cancelled.add(data.job);
  if (data.type === "download") downloadOnly(data);
  if (data.type === "transcribe") queue = queue.then(() => transcribe(data));
};
