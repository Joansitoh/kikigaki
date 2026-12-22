// Recibe audios de la página, los decodifica y se los pasa al worker.
// Un worker no puede decodificar audio, y este documento no debe bloquearse.

const SAMPLE_RATE = 16000;
const IDLE_MS = 5 * 60 * 1000; // el modelo ocupa mucha memoria: se suelta si no se usa

let worker = null;
let idleTimer = null;
let nextJob = 1;
const jobs = new Map(); // id -> puerto

function getWorker() {
  if (worker) return worker;
  worker = new Worker("worker.js", { type: "module" });
  worker.onmessage = ({ data }) => {
    const port = jobs.get(data.job);
    if (data.type === "done" || data.type === "error" || data.type === "need-model") finish(data.job);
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
  if (port.name !== "transcribe") return;
  const job = nextJob++;
  jobs.set(job, port);
  clearTimeout(idleTimer);

  port.onDisconnect.addListener(() => {
    if (!jobs.has(job)) return;
    worker?.postMessage({ type: "cancel", job });
    finish(job);
  });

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
      { type: "transcribe", job, samples, allowDownload: message.allowDownload === true },
      [samples.buffer],
    );
  });
});
