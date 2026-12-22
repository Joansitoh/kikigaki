// Parakeet TDT 0.6b v3 (NVIDIA, CC-BY-4.0) sobre onnxruntime-web, solo en CPU.
import * as ort from "../vendor/onnxruntime-web/ort.wasm.min.mjs";

const STATE = [2, 1, 640];
const MAX_TOKENS_PER_FRAME = 10;
const FRAME_SECONDS = 0.08;
const WORD_START = "\u2581";

export async function createParakeet(model) {
  ort.env.wasm.wasmPaths = new URL("../vendor/onnxruntime-web/", import.meta.url).href;
  ort.env.wasm.numThreads = Math.min(6, navigator.hardwareConcurrency);
  const open = (bytes) => ort.InferenceSession.create(bytes, { executionProviders: ["wasm"] });
  const features = await open(model.features);
  const encoder = await open(model.encoder);
  const decoder = await open(model.decoder);

  const vocab = [];
  for (const line of model.vocab.split("\n")) {
    const cut = line.lastIndexOf(" ");
    if (cut > 0) vocab[Number(line.slice(cut + 1))] = line.slice(0, cut);
  }
  const blank = vocab.indexOf("<blk>");

  const int64 = (value) => new ort.Tensor("int64", BigInt64Array.of(BigInt(value)), [1]);
  const int32 = (value, dims) => new ort.Tensor("int32", Int32Array.of(value), dims);
  const emptyState = () => new ort.Tensor("float32", new Float32Array(2 * 640), STATE);

  function argmax(data, from, to) {
    let best = from;
    for (let i = from + 1; i < to; i++) if (data[i] > data[best]) best = i;
    return best;
  }

  // Devuelve [{ text, time }]: cada palabra y el segundo en el que empieza.
  async function run(samples) {
    const mel = await features.run({
      waveforms: new ort.Tensor("float32", samples, [1, samples.length]),
      waveforms_lens: int64(samples.length),
    });
    const encoded = await encoder.run({ audio_signal: mel.features, length: mel.features_lens });
    const [, size, frames] = encoded.outputs.dims;
    const data = encoded.outputs.data;
    const length = Number(encoded.encoded_lengths.data[0]);

    // Decodificación voraz TDT: cada paso da un token y cuántos cuadros avanzar.
    const words = [];
    const frame = new Float32Array(size);
    let state1 = emptyState();
    let state2 = emptyState();
    let last = blank;
    let emitted = 0;
    for (let t = 0; t < length;) {
      for (let d = 0; d < size; d++) frame[d] = data[d * frames + t];
      const out = await decoder.run({
        encoder_outputs: new ort.Tensor("float32", frame, [1, size, 1]),
        targets: int32(last, [1, 1]),
        target_length: int32(1, [1]),
        input_states_1: state1,
        input_states_2: state2,
      });
      const scores = out.outputs.data;
      const token = argmax(scores, 0, vocab.length);
      let advance = argmax(scores, vocab.length, scores.length) - vocab.length;
      if (token !== blank) {
        const piece = vocab[token];
        if (piece.startsWith(WORD_START) || words.length === 0) words.push({ text: "", time: t * FRAME_SECONDS });
        words.at(-1).text += piece.replaceAll(WORD_START, "");
        last = token;
        state1 = out.output_states_1;
        state2 = out.output_states_2;
        emitted++;
      }
      if (advance === 0 && (token === blank || emitted >= MAX_TOKENS_PER_FRAME)) advance = 1;
      if (advance > 0) emitted = 0;
      t += advance;
    }
    return words.filter((word) => word.text);
  }

  return { run };
}
