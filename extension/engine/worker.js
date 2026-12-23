// Runs transcriptions one at a time and keeps the last model used loaded.
import { hasModel, downloadModel, readModel, modelBytes } from "./model-store.js";
import { MODELS } from "./models.js";
import { PADDING_SECONDS, SAMPLE_RATE, splitAudio } from "./split.js";
import { createTransducer } from "./transducer.js";

let engine = null; // promise of the loaded model
let loaded = null; // which one it is
let queue = Promise.resolve();
const cancelled = new Set();

async function transcribe({ job, model, samples, allowDownload }) {
  const send = (message) => postMessage({ job, ...message });
  try {
    if (cancelled.has(job)) return;
    if (!engine || loaded !== model) {
      if (!(await hasModel(model))) {
        if (!allowDownload) return send({ type: "need-model" });
        const total = modelBytes(model);
        await downloadModel(model, (received) => send({ type: "download", received, total }));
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

self.onmessage = ({ data }) => {
  if (data.type === "cancel") cancelled.add(data.job);
  if (data.type === "transcribe") queue = queue.then(() => transcribe(data));
};
