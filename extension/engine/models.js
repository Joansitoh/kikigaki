// The models to choose from. The first one is the default.
//   languages     what it understands, most common first; view.js draws the flags
//   features      the file in vendor/onnx-asr that turns audio into its input
//   layers        of the decoder state
//   frameSeconds  how much audio each step of the encoder covers
const huggingFace = (repository, revision) => `https://huggingface.co/${repository}/resolve/${revision}/`;

export const MODELS = {
  // Parakeet TDT 0.6b v3, by NVIDIA (CC BY 4.0).
  european: {
    languages: ["es", "en", "fr", "de", "it", "pt", "nl", "pl", "ro", "uk", "ru", "el", "cs", "hu", "sv", "da", "fi", "bg", "hr", "sk", "sl", "lt", "lv", "et", "mt"],
    folder: "parakeet-tdt-0.6b-v3",
    base: huggingFace("istupakov/parakeet-tdt-0.6b-v3-onnx", "2b137ccbd5ba5421c1e1391a227af0ab94a9beb5"),
    files: {
      encoder: { name: "encoder-model.int8.onnx", size: 636386400, sha256: "e8d4ad9e39f32d3fa75d7b688bd125fb9e4e471f84ef633254d8407982c80642" },
      decoder: { name: "decoder_joint-model.int8.onnx", size: 23543873, sha256: "d72f8bc415771d70a03ce0bc5cb4d585ea1affb38d6c8177b44552915e5863b6" },
      vocab: { name: "vocab.txt", size: 93939, sha256: "d58544679ea4bc6ac563d1f545eb7d474bd6cfa467f0a6e2c1dc1c7d37e3c35d" },
    },
    features: "nemo128.onnx",
    layers: 2,
    frameSeconds: 0.08,
  },
  // Conformer Transducer of the AINA project, by the Barcelona Supercomputing
  // Center (CC BY 4.0). Lowercase and without punctuation.
  catalan: {
    languages: ["ca", "es"],
    folder: "stt-ca-es-conformer-transducer-large",
    base: huggingFace("ferran-artero/stt_ca-es_conformer_transducer_large-onnx", "dae056c3822dacfde35802ab0ae14f26e37ae143"),
    files: {
      encoder: { name: "encoder.q8w.onnx", size: 191136891, sha256: "d70ce681a58f172dccd512b8197093aa3a6731565ede77a43645d1cea50f82df" },
      decoder: { name: "decoder_joint.onnx", size: 17402156, sha256: "92a53ddbcb93f38761d6303f10ba4cdef425706fe6436033932152f1a681f5c6" },
      vocab: { name: "tokens.txt", size: 1287, sha256: "d9eabbcdad78cbe92faec9117460cc4503611fa0e8f97d4202c9ba8bfea39ea5" },
    },
    features: "nemo80.onnx",
    layers: 1,
    frameSeconds: 0.04,
  },
  // Parakeet TDT 0.6b v3 trained in Basque by Itzune (CC BY 4.0).
  basque: {
    languages: ["eu"],
    folder: "parakeet-tdt-0.6b-v3-basque",
    base: huggingFace("xezpeleta/parakeet-tdt-0.6b-v3-basque-onnx-asr", "fb5705777bbcf444267d2d3907ebb181c2c2f55c"),
    files: {
      encoder: { name: "encoder-model.int8.onnx", size: 652282014, sha256: "182edb1fa1d40d5412187afa32a7dc5217678d2e1433f54f960232bf8d0cbf98" },
      decoder: { name: "decoder_joint-model.onnx", size: 72520894, sha256: "903932936c06e519a3c1525c7c5ce6bfa3720fc66c623a459a1b64907fd20479" },
      vocab: { name: "vocab.txt", size: 93939, sha256: "d58544679ea4bc6ac563d1f545eb7d474bd6cfa467f0a6e2c1dc1c7d37e3c35d" },
    },
    features: "nemo128.onnx",
    layers: 2,
    frameSeconds: 0.08,
  },
};

export const DEFAULT_MODEL = Object.keys(MODELS)[0];
