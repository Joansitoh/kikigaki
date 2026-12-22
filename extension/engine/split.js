// Prepara el audio para el modelo. Los límites salen de pruebas en español: con
// trozos largos, o sin silencio alrededor, Parakeet cambia a inglés o se calla.
export const SAMPLE_RATE = 16000;
export const PADDING_SECONDS = 0.5;
const MIN = 10 * SAMPLE_RATE;
const MAX = 20 * SAMPLE_RATE;
const PADDING = PADDING_SECONDS * SAMPLE_RATE;
const WINDOW = SAMPLE_RATE / 5;
const STEP = SAMPLE_RATE / 50;

function quietestPoint(samples, from, to) {
  let best = to;
  let bestEnergy = Infinity;
  for (let at = from; at + WINDOW <= to; at += STEP) {
    let energy = 0;
    for (let i = at; i < at + WINDOW; i++) energy += samples[i] * samples[i];
    if (energy < bestEnergy) {
      bestEnergy = energy;
      best = at + WINDOW / 2;
    }
  }
  return best;
}

function withPadding(samples) {
  const padded = new Float32Array(samples.length + 2 * PADDING);
  padded.set(samples, PADDING);
  return padded;
}

// Corta por el punto más silencioso entre los 10 y los 20 s, para no partir palabras.
// Cada trozo lleva el segundo del audio original en el que empieza.
export function splitAudio(samples) {
  const parts = [];
  let start = 0;
  while (samples.length - start > MAX) {
    const end = quietestPoint(samples, start + MIN, start + MAX);
    parts.push({ start: start / SAMPLE_RATE, samples: withPadding(samples.subarray(start, end)) });
    start = end;
  }
  parts.push({ start: start / SAMPLE_RATE, samples: withPadding(samples.subarray(start)) });
  return parts;
}
