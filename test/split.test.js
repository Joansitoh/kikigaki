import { expect, test } from "bun:test";
import { PADDING_SECONDS, SAMPLE_RATE, splitAudio } from "../extension/engine/split.js";

const PADDING = PADDING_SECONDS * SAMPLE_RATE;
const seconds = ({ samples }) => (samples.length - 2 * PADDING) / SAMPLE_RATE;
const tone = (length) => Float32Array.from({ length: length * SAMPLE_RATE }, (_, i) => Math.sin(i / 5));

test("una nota corta va entera, con silencio alrededor", () => {
  const [part, ...rest] = splitAudio(tone(6));
  expect(rest).toHaveLength(0);
  expect(seconds(part)).toBe(6);
  expect(part.samples.subarray(0, PADDING).every((v) => v === 0)).toBe(true);
  expect(part.samples.subarray(-PADDING).every((v) => v === 0)).toBe(true);
});

test("una nota larga se corta en la pausa y no pierde muestras", () => {
  const audio = tone(47);
  audio.fill(0, 14 * SAMPLE_RATE, 14.4 * SAMPLE_RATE);
  const parts = splitAudio(audio);
  expect(seconds(parts[0])).toBeGreaterThan(14);
  expect(seconds(parts[0])).toBeLessThan(14.4);
  for (const part of parts) expect(seconds(part)).toBeLessThanOrEqual(20);
  expect(parts[0].start).toBe(0);
  expect(parts[1].start).toBeCloseTo(seconds(parts[0]), 6);
  const joined = parts.flatMap((part) => [...part.samples.subarray(PADDING, -PADDING)]);
  expect(joined).toEqual([...audio]);
});

test("un audio vacío no falla", () => {
  expect(splitAudio(new Float32Array(0))).toHaveLength(1);
});
