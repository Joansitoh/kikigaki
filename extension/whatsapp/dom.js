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

    // The time is absolutely positioned at the bottom of the whole message, which
    // grows with the panel: anchored to the bubble, it stays next to the note.
    // Last child, and 4px instead of the 49px it has above a channel's buttons.
    const bubble = note.parentElement;
    if (bubble && bubble.nextElementSibling !== panel) {
      bubble.style.position = "relative";
      const time = bubble.lastElementChild;
      if (time !== note) time.style.bottom = "4px";
      bubble.after(panel);
    }
  },

  // At the top of the sidebar's lower group, above Settings. If WhatsApp changes
  // it, the button floats in a corner. Returns whether it has just been placed.
  attachSettings(button) {
    const items = document.querySelectorAll('header[data-testid="chatlist-header"] [data-navbar-item]');
    const first = items[0];
    let group = items[items.length - 1];
    while (group && !group.parentElement.contains(first)) group = group.parentElement;
    const place = first && group !== first ? group.firstElementChild : null;
    if (place) {
      if (place.firstElementChild === button) return false;
      button.classList.remove("floating");
      place.prepend(button);
      return true;
    }
    if (button.isConnected || this.findVoiceNotes().length === 0) return false;
    button.classList.add("floating");
    document.body.append(button);
    return true;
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
