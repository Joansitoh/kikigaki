// Se ejecuta dentro de la página: usa el código interno de WhatsApp para obtener
// el audio de un mensaje, igual que su botón de descarga. No reproduce la nota,
// así que no la marca como escuchada. No envía nada.
(() => {
  const DOWNLOAD_TIMEOUT_MS = 60000;
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const fail = (code) => Object.assign(new Error(code), { code });

  // Busca un dato en los componentes de WhatsApp que contienen al elemento.
  function findInProps(element, pick) {
    const fiberName = Object.keys(element).find((name) => name.startsWith("__reactFiber$"));
    let fiber = fiberName && element[fiberName];
    for (let i = 0; fiber && i < 60; i++, fiber = fiber.return) {
      const value = fiber.memoizedProps && pick(fiber.memoizedProps);
      if (value) return value;
    }
    return null;
  }

  function keyOf(element) {
    const key = findInProps(element, (props) => props.msgKey);
    return key ? String(key) : element.closest("[data-id]")?.dataset.id ?? null;
  }

  // Hace lo mismo que soltar la barra de la nota en ese punto: no la reproduce.
  function seek(note, { time, duration }) {
    const slider = note.querySelector('[role="slider"]');
    const playback = slider && findInProps(slider, (props) => props.playback?.onSeekEnd && props.playback);
    if (!playback) return false;
    // WhatsApp guarda la posición como fracción de su duración, que hasta la
    // primera reproducción está redondeada a segundos.
    playback.onSeekEnd((time / duration) * playback.duration);
    return true;
  }

  function findMessage(key) {
    const { MsgCollection } = window.require("WAWebMsgCollection");
    return MsgCollection.get(key) ?? null;
  }

  async function cachedBlob(message) {
    const media = message.mediaData;
    const hash = media?.filehash;
    const memory = window.require("WAWebMediaInMemoryBlobCache").InMemoryMediaBlobCache;
    const inMemory = hash && memory.get(hash);
    if (inMemory) return inMemory;
    try {
      const attached = media?.mediaBlob;
      if (attached instanceof Blob) return attached;
      if (attached) return attached.forceToBlob();
    } catch {
      // WhatsApp ya la había liberado.
    }
    const stored = hash && (await window.require("WAWebMediaStore").LruMediaStore.get(hash).catch(() => null));
    return stored ? new Blob([stored]) : null;
  }

  async function readAudio(key) {
    if (typeof window.require !== "function") throw fail("whatsapp-changed");
    const message = findMessage(key);
    if (!message?.mediaData) throw fail("not-found");
    if (message.isViewOnce) throw fail("view-once");

    let blob = await cachedBlob(message);
    if (!blob) {
      const download = message.downloadMedia({ downloadEvenIfExpensive: true, isUserInitiated: true, rmrReason: 1 });
      await Promise.race([download, sleep(DOWNLOAD_TIMEOUT_MS)]).catch(() => {});
      blob = await cachedBlob(message);
    }
    if (!blob) throw fail("audio-unavailable");
    return blob.arrayBuffer();
  }

  document.addEventListener("glosa:identify", ({ target }) => {
    let key = null;
    try {
      key = keyOf(target);
    } catch {
      // Sin identificador no se ofrece el botón.
    }
    if (key) target.dataset.glosaKey = key;
    else delete target.dataset.glosaKey;
  });

  // Cancelar el evento es la forma de responder que se ha movido.
  document.addEventListener("glosa:seek", (event) => {
    try {
      if (seek(event.target, JSON.parse(event.detail))) event.preventDefault();
    } catch {
      // Sin cancelar: no se ha podido mover.
    }
  });

  document.addEventListener("glosa:read-audio", async ({ target, detail: request }) => {
    const reply = { source: "glosa-page", request };
    try {
      const audio = await readAudio(target.dataset.glosaKey);
      window.postMessage({ ...reply, audio }, location.origin, [audio]);
    } catch (err) {
      window.postMessage({ ...reply, error: typeof err?.code === "string" ? err.code : "whatsapp-changed" }, location.origin);
    }
  });
})();
