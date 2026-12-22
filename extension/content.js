// Pone un botón "Transcribir" bajo cada nota de voz y muestra el resultado.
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

const STYLE = `
  :host { display: block; box-sizing: border-box; width: 0; min-width: 100%; padding: 0 9px 8px; font-size: 13px; line-height: 1.45; }
  [hidden] { display: none !important; }
  button { font: inherit; color: inherit; background: color-mix(in srgb, currentColor 9%, transparent); border: 0; border-radius: 99px; padding: 3px 11px; cursor: pointer; }
  button:hover { background: color-mix(in srgb, currentColor 18%, transparent); }
  button:focus-visible { outline: 2px solid currentColor; }
  .actions { display: flex; gap: 6px; }
  .text { margin: 0 0 4px; font-size: 14.2px; white-space: pre-wrap; overflow-wrap: anywhere; user-select: text; cursor: text; }
  .status { margin: 0 0 4px; opacity: .8; }
  progress { display: block; width: 100%; accent-color: #00a884; }
`;

const notes = new Map(); // identificador del mensaje -> { state, ... }
const hosts = new WeakMap(); // elemento de la nota -> interfaz

const megabytes = (bytes) => Math.round(bytes / 1e6);

function element(tag, props = {}) {
  return Object.assign(document.createElement(tag), props);
}

function createView() {
  const host = element("glosa-transcript");
  const root = host.attachShadow({ mode: "closed" });
  // Que WhatsApp no interprete estos clics y teclas (doble clic = responder).
  for (const type of ["click", "dblclick", "mousedown", "mouseup", "pointerdown", "keydown", "keyup", "contextmenu"]) {
    root.addEventListener(type, (event) => event.stopPropagation());
  }
  const view = {
    host,
    key: null,
    text: element("p", { className: "text" }),
    status: element("p", { className: "status", role: "status" }),
    progress: element("progress", { max: 1, ariaLabel: "Progreso" }),
    primary: element("button", { type: "button" }),
    copy: element("button", { type: "button", textContent: "Copiar" }),
  };
  const actions = element("div", { className: "actions" });
  actions.append(view.primary, view.copy);
  root.append(element("style", { textContent: STYLE }), view.text, view.status, view.progress, actions);
  return view;
}

function describe(entry) {
  switch (entry?.state) {
    case "audio": return { status: "Obteniendo el audio…", busy: true };
    case "waiting": return { status: "Preparando…", busy: true };
    case "loading": return { status: "Cargando el modelo…", busy: true };
    case "download":
      return {
        status: `Descargando el modelo: ${megabytes(entry.received)} de ${megabytes(entry.total)} MB. Solo la primera vez.`,
        busy: true,
        value: entry.received / entry.total,
      };
    case "progress":
      return { status: "Transcribiendo…", busy: true, value: entry.total > 1 ? entry.done / entry.total : undefined, text: entry.text };
    case "need-model":
      return {
        status: `Para transcribir en este PC hay que descargar el modelo una vez (${megabytes(entry.bytes)} MB). Tus audios no salen del PC.`,
        primary: "Descargar y transcribir",
      };
    case "done":
      return entry.text
        ? { text: entry.open ? entry.text : "", primary: entry.open ? "Ocultar" : "Ver transcripción", copy: entry.open }
        : { status: "No se ha detectado voz.", primary: "Reintentar" };
    case "error": return { status: ERRORS[entry.code] ?? ERRORS.engine, primary: "Reintentar" };
    default: return { primary: "Transcribir" };
  }
}

function render(view) {
  const { text = "", status = "", busy = false, value, primary = "", copy = false } = describe(notes.get(view.key));
  view.text.textContent = text;
  view.text.hidden = !text;
  if (view.status.textContent !== status) view.status.textContent = status;
  view.status.hidden = !status;
  view.progress.hidden = !busy;
  if (value === undefined) view.progress.removeAttribute("value");
  else view.progress.value = value;
  view.primary.textContent = primary;
  view.primary.hidden = !primary;
  view.copy.hidden = !copy;
}

function update(key, entry) {
  notes.set(key, entry);
  for (const note of glosaDom.findVoiceNotes()) {
    const view = hosts.get(note);
    if (view?.key === key) render(view);
  }
}

function readAudio(note) {
  const request = crypto.randomUUID();
  return new Promise((resolve, reject) => {
    const onMessage = ({ source, data }) => {
      if (source !== window || data?.source !== "glosa-page" || data.request !== request) return;
      window.removeEventListener("message", onMessage);
      if (data.audio) resolve(new Uint8Array(data.audio));
      else reject(Object.assign(new Error(data.error), { code: data.error }));
    };
    window.addEventListener("message", onMessage);
    note.dispatchEvent(new CustomEvent("glosa:read-audio", { bubbles: true, detail: request }));
  });
}

async function transcribe(note, key, allowDownload) {
  try {
    update(key, { state: "audio" });
    const audio = await readAudio(note);
    update(key, { state: "waiting" });
    if (!chrome.runtime?.id) throw Object.assign(new Error(), { code: "reloaded" });
    const engine = await chrome.runtime.sendMessage({ type: "ensure-engine" });
    if (!engine?.ok) throw Object.assign(new Error(), { code: "engine" });

    const port = chrome.runtime.connect({ name: "transcribe" });
    port.onDisconnect.addListener(() => {
      if (!["done", "error", "need-model"].includes(notes.get(key).state)) update(key, { state: "error", code: "engine" });
    });
    port.onMessage.addListener((message) => {
      const { type, job, ...rest } = message;
      update(key, { state: type, open: true, ...rest });
      if (type === "done" || type === "error" || type === "need-model") port.disconnect();
    });
    port.postMessage({ audio: audio.toBase64(), allowDownload });
  } catch (err) {
    update(key, { state: "error", code: err?.code ?? "engine" });
  }
}

function onPrimary(note, view) {
  const entry = notes.get(view.key);
  if (entry?.state === "done" && entry.text) update(view.key, { ...entry, open: !entry.open });
  else transcribe(note, view.key, entry?.state === "need-model" || entry?.code === "download");
}

function scan() {
  for (const note of glosaDom.findVoiceNotes()) {
    const key = glosaDom.keyOf(note);
    let view = hosts.get(note);
    if (!key) {
      view?.host.remove();
      continue;
    }
    if (!view) {
      view = createView();
      const created = view;
      created.primary.addEventListener("click", () => onPrimary(note, created));
      created.copy.addEventListener("click", async () => {
        await navigator.clipboard.writeText(notes.get(created.key)?.text ?? "");
        created.copy.textContent = "Copiado";
        setTimeout(() => { created.copy.textContent = "Copiar"; }, 1500);
      });
      hosts.set(note, view);
    }
    if (view.key !== key) {
      view.key = key;
      render(view);
    }
    glosaDom.attach(note, view.host);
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
