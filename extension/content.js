// Keeps the state of each voice note and connects it to the view and the engine.
// Transcripts only live in memory while WhatsApp is open.

const FINAL_STATES = ["done", "error", "need-model"];
const NO_WORDS = [];

const notes = new Map(); // message key -> { state, ... }
const views = new WeakMap(); // note element -> { key, view }
let library = null; // { models, selected, update, error }, as the engine tells it
let announced = false; // the new version, only once each time WhatsApp opens

const megabytes = (bytes) => Math.round(bytes / 1e6);
const fail = (code) => Object.assign(new Error(code), { code });

const chosenModel = () => library?.models.find(({ id }) => id === library.selected);

// The chosen model isn't the one that wrote this text.
const isOutdated = (entry) => entry.state === "done" && library !== null && entry.model !== library.selected;

function describe(entry) {
  const base = {
    label: kikigakiStrings.transcribe, words: NO_WORDS, status: "", action: "", open: true, busy: false, downloading: false, copy: false,
    library, choosing: entry?.choosing === true && library !== null, update: entry?.update ?? "",
  };
  const chosen = chosenModel();
  const download = chosen && !chosen.downloaded ? kikigakiStrings.download : "";
  const busy = { ...base, busy: true, label: kikigakiStrings.transcribing };
  switch (entry?.state) {
    case "audio": return { ...busy, status: kikigakiStrings.readingAudio };
    case "waiting": return { ...busy, status: kikigakiStrings.preparing };
    case "loading": return { ...busy, status: kikigakiStrings.loadingModel };
    case "download":
      return {
        ...busy,
        status: kikigakiStrings.downloading(megabytes(entry.received), megabytes(entry.total)),
        downloading: true,
        value: entry.received / entry.total,
      };
    case "progress":
      return {
        ...busy,
        words: entry.words,
        status: entry.words.length ? "" : kikigakiStrings.transcribing,
        value: entry.total > 1 ? Math.max(0.05, entry.done / entry.total) : undefined,
      };
    case "need-model":
      return {
        ...base,
        label: kikigakiStrings.close,
        status: download && kikigakiStrings.needModel(megabytes(chosen.bytes)),
        action: download || kikigakiStrings.transcribe,
      };
    case "done":
      if (!entry.words.length) return { ...base, status: kikigakiStrings.noSpeech, action: (isOutdated(entry) && download) || kikigakiStrings.retry };
      return {
        ...base,
        label: entry.open ? kikigakiStrings.hide : kikigakiStrings.show,
        words: entry.words,
        status: entry.notice ?? "",
        action: isOutdated(entry) ? download || kikigakiStrings.transcribeAgain : "",
        open: entry.open,
        copy: true,
      };
    case "error": return { ...base, status: kikigakiStrings.errors[entry.code] ?? kikigakiStrings.errors.engine, action: kikigakiStrings.retry };
    default: return { ...base, open: false };
  }
}

function update(key, entry) {
  if (entry) notes.set(key, entry);
  else notes.delete(key);
  for (const note of kikigakiDom.findVoiceNotes()) {
    const shown = views.get(note);
    if (shown?.key === key) shown.view.render(describe(entry));
  }
}

// Asks the engine for the models, or to choose or delete one. Every note shows
// the same list.
async function updateModels(action, id) {
  if (!chrome.runtime?.id) throw fail("reloaded");
  const engine = await chrome.runtime.sendMessage({ type: "ensure-engine" });
  if (!engine?.ok) throw fail("engine");
  library = (await chrome.runtime.sendMessage({ type: "models", action, id })) ?? library;
  if (!library) throw fail("engine");
  for (const note of kikigakiDom.findVoiceNotes()) {
    const shown = views.get(note);
    if (shown && notes.has(shown.key)) shown.view.render(describe(notes.get(shown.key)));
  }
}

async function transcribe(note, key, allowDownload = false) {
  try {
    update(key, { state: "audio" });
    const audio = await kikigakiDom.readAudio(note);
    update(key, { state: "waiting" });
    if (!chrome.runtime?.id) throw fail("reloaded");
    const engine = await chrome.runtime.sendMessage({ type: "ensure-engine" });
    if (!engine?.ok) throw fail("engine");

    const port = chrome.runtime.connect({ name: "transcribe" });
    port.onDisconnect.addListener(() => {
      if (!FINAL_STATES.includes(notes.get(key)?.state)) update(key, { state: "error", code: "engine" });
    });
    port.onMessage.addListener(async ({ type, job, ...rest }) => {
      if (FINAL_STATES.includes(type)) {
        // The note shows which models there are and whether they are downloaded.
        try {
          await updateModels();
        } catch (err) {
          if (type === "need-model") [type, rest] = ["error", { code: err?.code ?? "engine" }];
        }
        port.disconnect();
        if (type === "done" && library?.update && !announced) {
          announced = true;
          rest.update = library.update;
        }
      }
      update(key, { state: type, open: true, choosing: type === "need-model", ...rest });
    });
    port.postMessage({ audio: audio.toBase64(), allowDownload });
  } catch (err) {
    update(key, { state: "error", code: err?.code ?? "engine" });
  }
}

function createView(note) {
  const shown = { key: null, view: null };
  const entry = () => notes.get(shown.key);
  const changeModels = (action, id) => updateModels(action, id).catch((err) => update(shown.key, { state: "error", code: err?.code ?? "engine" }));
  shown.view = createKikigakiView({
    onToggle() {
      const { state, words, open } = entry() ?? {};
      if (state === "done" && words.length) update(shown.key, { ...entry(), open: !open });
      else if (state === "need-model") update(shown.key, null);
      else transcribe(note, shown.key);
    },
    // Only downloads when the button said so.
    onAction: () => transcribe(note, shown.key, entry().state === "need-model" || entry().code === "download" || isOutdated(entry())),
    async onChoose() {
      const choosing = !entry().choosing;
      update(shown.key, { ...entry(), choosing });
      if (choosing) await changeModels();
    },
    onSelect: (id) => changeModels("select", id),
    onDelete: (id) => changeModels("delete", id),
    onWord(time) {
      const { duration, notice } = entry();
      const next = kikigakiDom.seek(note, time, duration) ? undefined : kikigakiStrings.playFirst;
      if (notice !== next) update(shown.key, { ...entry(), notice: next });
    },
    onCopy: () => navigator.clipboard.writeText(entry().words.map((word) => word.text).join(" ")),
  });
  return shown;
}

function scan() {
  for (const note of kikigakiDom.findVoiceNotes()) {
    const key = kikigakiDom.keyOf(note);
    let shown = views.get(note);
    if (!key) {
      shown?.view.button.remove();
      shown?.view.panel.remove();
      continue;
    }
    if (!shown) views.set(note, (shown = createView(note)));
    kikigakiDom.attach(note, shown.view.button, shown.view.panel);
    if (shown.key !== key) {
      shown.key = key;
      // Coming back to a transcribed message shows the text without animation.
      shown.view.render(describe(notes.get(key)), { animate: false });
    }
  }
}

// WhatsApp creates and destroys messages while scrolling: check at most once per
// frame.
let scheduled = false;
new MutationObserver(() => {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => {
    scheduled = false;
    scan();
  });
}).observe(document.body, { childList: true, subtree: true });
scan();
