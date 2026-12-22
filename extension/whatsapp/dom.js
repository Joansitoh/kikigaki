// The only module that knows WhatsApp's HTML. Checked with 2.3000.1060370297.
// Whatever depends on its internal code is in page.js.
globalThis.kikigakiDom = {
  findVoiceNotes: () => document.querySelectorAll('[data-testid="ptt_audio_body"]'),

  attach(note, button, panel) {
    // Between play and the seek bar: climb from the bar to the row that also
    // holds play. In sent messages the picture comes first.
    let bar = note.querySelector('[role="slider"]');
    while (bar && bar !== note && !bar.parentElement.querySelector("button")) bar = bar.parentElement;
    if (bar && bar !== note && bar.previousElementSibling !== button) bar.before(button);

    // The time is absolutely positioned at the bottom of the bubble: the text
    // goes after it, not inside, so they don't overlap.
    const bubble = note.parentElement;
    if (bubble && bubble.nextElementSibling !== panel) bubble.after(panel);
  },

  // page.js answers synchronously by writing the key on the note.
  keyOf(note) {
    note.dispatchEvent(new CustomEvent("kikigaki:identify", { bubbles: true }));
    return note.dataset.kikigakiKey ?? null;
  },

  // Moves the note to that second without playing it. page.js cancels the event
  // when it succeeds.
  seek(note, time, duration) {
    const detail = JSON.stringify({ time, duration });
    return !note.dispatchEvent(new CustomEvent("kikigaki:seek", { bubbles: true, cancelable: true, detail }));
  },

  readAudio(note) {
    const request = crypto.randomUUID();
    return new Promise((resolve, reject) => {
      const onMessage = ({ source, data }) => {
        if (source !== window || data?.source !== "kikigaki-page" || data.request !== request) return;
        window.removeEventListener("message", onMessage);
        if (data.audio) resolve(new Uint8Array(data.audio));
        else reject(Object.assign(new Error(data.error), { code: data.error }));
      };
      window.addEventListener("message", onMessage);
      note.dispatchEvent(new CustomEvent("kikigaki:read-audio", { bubbles: true, detail: request }));
    });
  },
};
