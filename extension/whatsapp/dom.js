// Único módulo que conoce el HTML de WhatsApp. Comprobado con 2.3000.1060370297.
// Lo que depende de su código interno está en page.js.
globalThis.glosaDom = {
  findVoiceNotes: () => document.querySelectorAll('[data-testid="ptt_audio_body"]'),

  attach(note, button, panel) {
    // Entre el play y la barra: se sube desde la barra hasta la fila que tiene
    // también el play. En los mensajes enviados, la foto va delante.
    let bar = note.querySelector('[role="slider"]');
    while (bar && bar !== note && !bar.parentElement.querySelector("button")) bar = bar.parentElement;
    if (bar && bar !== note && bar.previousElementSibling !== button) bar.before(button);

    // La hora va en posición absoluta al pie de la burbuja: el texto va después
    // de ella y no dentro, para no quedar debajo.
    const bubble = note.parentElement;
    if (bubble && bubble.nextElementSibling !== panel) bubble.after(panel);
  },

  // page.js responde de forma síncrona escribiendo el identificador en la nota.
  keyOf(note) {
    note.dispatchEvent(new CustomEvent("glosa:identify", { bubbles: true }));
    return note.dataset.glosaKey ?? null;
  },

  // Mueve la nota a ese segundo sin reproducirla. page.js cancela el evento si
  // lo ha conseguido.
  seek(note, time, duration) {
    const detail = JSON.stringify({ time, duration });
    return !note.dispatchEvent(new CustomEvent("glosa:seek", { bubbles: true, cancelable: true, detail }));
  },

  readAudio(note) {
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
  },
};
