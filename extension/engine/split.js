// Prepares the audio for the model. The limits come from tests in Spanish: with
// long chunks, or without silence around them, Parakeet switches to English or
// goes quiet.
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

// Cuts at the quietest point between 10 and 20 s, to avoid splitting words.
// Each chunk carries the second of the original audio it starts at.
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
