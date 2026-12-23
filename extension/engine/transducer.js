// Runs the models of models.js, all NeMo transducers, on onnxruntime-web. CPU only.
import * as ort from "../vendor/onnxruntime-web/ort.wasm.min.mjs";

const MAX_TOKENS_PER_FRAME = 10;
const WORD_START = "\u2581";

// files: the bytes of each part. layers and frameSeconds: see models.js.
export async function createTransducer(files, { layers, frameSeconds }) {
  ort.env.wasm.wasmPaths = new URL("../vendor/onnxruntime-web/", import.meta.url).href;
  ort.env.wasm.numThreads = Math.min(6, navigator.hardwareConcurrency);
  const open = (bytes) => ort.InferenceSession.create(bytes, { executionProviders: ["wasm"] });
  const features = await open(files.features);
  const encoder = await open(files.encoder);
  const decoder = await open(files.decoder);

  const vocab = [];
  for (const line of files.vocab.split(/\r?\n/)) {
    if (!line) continue;
    // "token number", or only the token when the lines are already in order.
    const cut = line.lastIndexOf(" ");
    if (cut > 0) vocab[Number(line.slice(cut + 1))] = line.slice(0, cut);
    else vocab.push(line);
  }
  // Blank is always the last token, and some lists leave it out.
  if (!vocab.includes("<blk>")) vocab.push("<blk>");
  const blank = vocab.indexOf("<blk>");

  const int64 = (value) => new ort.Tensor("int64", BigInt64Array.of(BigInt(value)), [1]);
  const int32 = (value, dims) => new ort.Tensor("int32", Int32Array.of(value), dims);
  const emptyState = () => new ort.Tensor("float32", new Float32Array(layers * 640), [layers, 1, 640]);

  function argmax(data, from, to) {
    let best = from;
    for (let i = from + 1; i < to; i++) if (data[i] > data[best]) best = i;
    return best;
  }

  // Returns [{ text, time }]: each word and the second it starts at.
  async function run(samples) {
    const mel = await features.run({
      waveforms: new ort.Tensor("float32", samples, [1, samples.length]),
      waveforms_lens: int64(samples.length),
    });
    const encoded = await encoder.run({ audio_signal: mel.features, length: mel.features_lens });
    const [, size, frames] = encoded.outputs.dims;
    const data = encoded.outputs.data;
    const length = Number(encoded.encoded_lengths.data[0]);

    // Greedy decoding: each step gives a token and, in TDT models, how many frames
    // to advance. The others only advance on blank.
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
        if (piece.startsWith(WORD_START) || words.length === 0) words.push({ text: "", time: t * frameSeconds });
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

  const release = () => Promise.all([features, encoder, decoder].map((session) => session.release()));

  return { run, release };
}
