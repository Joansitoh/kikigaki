// Receives audio from the page, decodes it and hands it to the worker.
// A worker can't decode audio, and this document must not block. It also keeps
// which model is chosen and deletes the downloaded ones.
import { deleteModel, hasModel, modelBytes, storedBytes } from "./model-store.js";
import { DEFAULT_MODEL, MODELS } from "./models.js";
import { availableUpdate, checkForUpdate } from "./updates.js";

const SAMPLE_RATE = 16000;
const IDLE_MS = 5 * 60 * 1000; // the model takes a lot of memory: drop it when unused

let worker = null;
let idleTimer = null;
let nextJob = 1;
const jobs = new Map(); // id -> port

function getWorker() {
  if (worker) return worker;
  worker = new Worker("worker.js", { type: "module" });
  worker.onmessage = ({ data }) => {
    const port = jobs.get(data.job);
    if (["done", "downloaded", "error", "need-model"].includes(data.type)) finish(data.job);
    port?.postMessage(data);
  };
  worker.onerror = () => {
    for (const [job, port] of jobs) port.postMessage({ job, type: "error", code: "engine" });
    jobs.clear();
    stopWorker();
  };
  return worker;
}

function stopWorker() {
  worker?.terminate();
  worker = null;
}

function finish(job) {
  jobs.delete(job);
  clearTimeout(idleTimer);
  if (jobs.size === 0) idleTimer = setTimeout(stopWorker, IDLE_MS);
}

function selectedModel() {
  const id = localStorage.getItem("model");
  return Object.hasOwn(MODELS, id) ? id : DEFAULT_MODEL;
}

async function listModels() {
  const models = await Promise.all(Object.entries(MODELS).map(async ([id, { languages }]) => (
    { id, languages, bytes: modelBytes(id), downloaded: await hasModel(id), stored: await storedBytes(id) }
  )));
  return { models, selected: selectedModel(), update: await availableUpdate() };
}

async function changeModels({ action, id }) {
  if (action === "select" && Object.hasOwn(MODELS, id)) localStorage.setItem("model", id);
  if (action === "delete" && Object.hasOwn(MODELS, id)) {
    if (jobs.size > 0) return { ...(await listModels()), error: "busy" };
    stopWorker(); // it may have this model in memory
    await deleteModel(id);
  }
  return listModels();
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== "models") return;
  changeModels(message).then(sendResponse, () => sendResponse(null));
  return true;
});

async function decode(bytes) {
  const context = new OfflineAudioContext(1, 1, SAMPLE_RATE);
  const buffer = await context.decodeAudioData(bytes.buffer);
  const mono = buffer.getChannelData(0).slice();
  for (let c = 1; c < buffer.numberOfChannels; c++) {
    const channel = buffer.getChannelData(c);
    for (let i = 0; i < mono.length; i++) mono[i] += channel[i];
  }
  if (buffer.numberOfChannels > 1) for (let i = 0; i < mono.length; i++) mono[i] /= buffer.numberOfChannels;
  return mono;
}

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== "transcribe" && port.name !== "download") return;
  const job = nextJob++;
  jobs.set(job, port);
  clearTimeout(idleTimer);

  port.onDisconnect.addListener(() => {
    if (!jobs.has(job)) return;
    worker?.postMessage({ type: "cancel", job });
    finish(job);
  });

  if (port.name === "download") {
    port.onMessage.addListener(({ model }) => {
      if (Object.hasOwn(MODELS, model)) getWorker().postMessage({ type: "download", job, model });
    });
    return;
  }

  checkForUpdate(); // the answer arrives while it transcribes
  port.onMessage.addListener(async (message) => {
    let samples;
    try {
      samples = await decode(Uint8Array.fromBase64(message.audio));
    } catch {
      port.postMessage({ job, type: "error", code: "decode" });
      finish(job);
      return;
    }
    if (!jobs.has(job)) return;
    getWorker().postMessage(
      { type: "transcribe", job, model: selectedModel(), samples, allowDownload: message.allowDownload === true },
      [samples.buffer],
    );
  });
});
