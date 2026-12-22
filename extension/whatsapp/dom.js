// Único módulo que conoce el HTML de WhatsApp. Comprobado con 2.3000.1060370297.
// Lo que depende de su código interno está en page.js.
globalThis.glosaDom = {
  findVoiceNotes: () => document.querySelectorAll('[data-testid="ptt_audio_body"]'),

  // La hora va en posición absoluta al pie de la burbuja: hay que ir después de
  // ella y no dentro, para no quedar debajo.
  attach(note, host) {
    const bubble = note.parentElement;
    if (bubble && bubble.nextElementSibling !== host) bubble.after(host);
  },

  // page.js responde de forma síncrona escribiendo el identificador en la nota.
  keyOf(note) {
    note.dispatchEvent(new CustomEvent("glosa:identify", { bubbles: true }));
    return note.dataset.glosaKey ?? null;
  },
};
