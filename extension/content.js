// Lleva el estado de cada nota de voz y lo conecta con la vista y el motor.
// Las transcripciones solo se guardan en memoria mientras WhatsApp está abierto.

const ERRORS = {
  "not-found": "WhatsApp no encuentra este mensaje. Sube y baja en el chat y vuelve a intentarlo.",
  "view-once": "Las notas de voz de una sola escucha no se pueden transcribir.",
  "audio-unavailable": "WhatsApp no ha podido descargar el audio. Puede que ya no esté disponible.",
  "whatsapp-changed": "WhatsApp ha cambiado y Glosa no puede leer el audio. Hay que actualizar Glosa.",
  decode: "No se ha podido leer este audio.",
  download: "No se ha podido descargar el modelo. Comprueba tu conexión; seguirá por donde iba.",
  space: "No hay espacio suficiente para guardar el modelo.",
  engine: "La transcripción ha fallado.",
  reloaded: "Glosa se ha actualizado. Reinicia WhatsApp para seguir usándola.",
};
const FINAL_STATES = ["done", "error", "need-model"];
const NO_WORDS = [];

const notes = new Map(); // identificador del mensaje -> { state, ... }
const views = new WeakMap(); // elemento de la nota -> { key, view }

const megabytes = (bytes) => Math.round(bytes / 1e6);
const fail = (code) => Object.assign(new Error(code), { code });

function describe(entry) {
  const base = { label: "Transcribir", words: NO_WORDS, status: "", action: "", open: true, busy: false, downloading: false, copy: false };
  const busy = { ...base, busy: true, label: "Transcribiendo…" };
  switch (entry?.state) {
    case "audio": return { ...busy, status: "Obteniendo el audio…" };
    case "waiting": return { ...busy, status: "Preparando…" };
    case "loading": return { ...busy, status: "Cargando el modelo…" };
    case "download":
      return {
        ...busy,
        status: `Descargando el modelo: ${megabytes(entry.received)} de ${megabytes(entry.total)} MB. Solo la primera vez.`,
        downloading: true,
        value: entry.received / entry.total,
      };
    case "progress":
      return {
        ...busy,
        words: entry.words,
        status: entry.words.length ? "" : "Transcribiendo…",
        value: entry.total > 1 ? Math.max(0.05, entry.done / entry.total) : undefined,
      };
    case "need-model":
      return {
        ...base,
        label: "Cerrar",
        status: `Para transcribir en este PC hay que descargar el modelo una vez (${megabytes(entry.bytes)} MB). Tus audios no salen del PC.`,
        action: "Descargar y transcribir",
      };
    case "done":
      if (!entry.words.length) return { ...base, status: "No se ha detectado voz.", action: "Reintentar" };
      return {
        ...base,
        label: entry.open ? "Ocultar transcripción" : "Ver transcripción",
        words: entry.words,
        status: entry.notice ?? "",
        open: entry.open,
        copy: true,
      };
    case "error": return { ...base, status: ERRORS[entry.code] ?? ERRORS.engine, action: "Reintentar" };
    default: return { ...base, open: false };
  }
}

function update(key, entry) {
  if (entry) notes.set(key, entry);
  else notes.delete(key);
  for (const note of glosaDom.findVoiceNotes()) {
    const shown = views.get(note);
    if (shown?.key === key) shown.view.render(describe(entry));
  }
}

async function transcribe(note, key, allowDownload = false) {
  try {
    update(key, { state: "audio" });
    const audio = await glosaDom.readAudio(note);
    update(key, { state: "waiting" });
    if (!chrome.runtime?.id) throw fail("reloaded");
    const engine = await chrome.runtime.sendMessage({ type: "ensure-engine" });
    if (!engine?.ok) throw fail("engine");

    const port = chrome.runtime.connect({ name: "transcribe" });
    port.onDisconnect.addListener(() => {
      if (!FINAL_STATES.includes(notes.get(key)?.state)) update(key, { state: "error", code: "engine" });
    });
    port.onMessage.addListener(({ type, job, ...rest }) => {
      update(key, { state: type, open: true, ...rest });
      if (FINAL_STATES.includes(type)) port.disconnect();
    });
    port.postMessage({ audio: audio.toBase64(), allowDownload });
  } catch (err) {
    update(key, { state: "error", code: err?.code ?? "engine" });
  }
}

function createView(note) {
  const shown = { key: null, view: null };
  const entry = () => notes.get(shown.key);
  shown.view = createGlosaView({
    onToggle() {
      const { state, words, open } = entry() ?? {};
      if (state === "done" && words.length) update(shown.key, { ...entry(), open: !open });
      else if (state === "need-model") update(shown.key, null);
      else transcribe(note, shown.key);
    },
    onAction: () => transcribe(note, shown.key, entry()?.state === "need-model" || entry()?.code === "download"),
    onWord(time) {
      const { duration, notice } = entry();
      const next = glosaDom.seek(note, time, duration) ? undefined : "Reproduce la nota una vez para poder moverte por ella.";
      if (notice !== next) update(shown.key, { ...entry(), notice: next });
    },
    onCopy: () => navigator.clipboard.writeText(entry().words.map((word) => word.text).join(" ")),
  });
  return shown;
}

function scan() {
  for (const note of glosaDom.findVoiceNotes()) {
    const key = glosaDom.keyOf(note);
    let shown = views.get(note);
    if (!key) {
      shown?.view.button.remove();
      shown?.view.panel.remove();
      continue;
    }
    if (!shown) views.set(note, (shown = createView(note)));
    glosaDom.attach(note, shown.view.button, shown.view.panel);
    if (shown.key !== key) {
      shown.key = key;
      // Al volver a un mensaje ya transcrito, el texto aparece sin animación.
      shown.view.render(describe(notes.get(key)), { animate: false });
    }
  }
}

// WhatsApp crea y destruye los mensajes al desplazarse: se revisa como mucho una
// vez por cuadro.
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
