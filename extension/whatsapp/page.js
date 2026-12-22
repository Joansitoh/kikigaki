// Runs inside the page: uses WhatsApp's internal code to get the audio of a
// message, like its own download button. It doesn't play the note, so it isn't
// marked as played. It sends nothing.
(() => {
  const DOWNLOAD_TIMEOUT_MS = 60000;
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const fail = (code) => Object.assign(new Error(code), { code });

  // Looks for a value in the WhatsApp components that contain the element.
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

  // Same as dropping the note's seek bar at that point: it doesn't play it.
  function seek(note, { time, duration }) {
    const slider = note.querySelector('[role="slider"]');
    const playback = slider && findInProps(slider, (props) => props.playback?.onSeekEnd && props.playback);
    if (!playback) return false;
    // WhatsApp keeps the position as a fraction of its duration, which is rounded
    // to seconds until the note is first played.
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
      // WhatsApp had already released it.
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

  document.addEventListener("kikigaki:identify", ({ target }) => {
    let key = null;
    try {
      key = keyOf(target);
    } catch {
      // Without a key the button isn't offered.
    }
    if (key) target.dataset.kikigakiKey = key;
    else delete target.dataset.kikigakiKey;
  });

  // Canceling the event is how it reports that the note has moved.
  document.addEventListener("kikigaki:seek", (event) => {
    try {
      if (seek(event.target, JSON.parse(event.detail))) event.preventDefault();
    } catch {
      // Not canceled: the note couldn't be moved.
    }
  });

  document.addEventListener("kikigaki:read-audio", async ({ target, detail: request }) => {
    const reply = { source: "kikigaki-page", request };
    try {
      const audio = await readAudio(target.dataset.kikigakiKey);
      window.postMessage({ ...reply, audio }, location.origin, [audio]);
    } catch (err) {
      window.postMessage({ ...reply, error: typeof err?.code === "string" ? err.code : "whatsapp-changed" }, location.origin);
    }
  });
})();
