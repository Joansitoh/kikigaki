// Descarga el modelo una sola vez, comprueba su huella y lo guarda en el
// almacenamiento privado de la extensión. Lo único que se pide a Internet.
const BASE =
  "https://huggingface.co/istupakov/parakeet-tdt-0.6b-v3-onnx/resolve/2b137ccbd5ba5421c1e1391a227af0ab94a9beb5/";

const FILES = {
  encoder: { name: "encoder-model.int8.onnx", size: 636386400, sha256: "e8d4ad9e39f32d3fa75d7b688bd125fb9e4e471f84ef633254d8407982c80642" },
  decoder: { name: "decoder_joint-model.int8.onnx", size: 23543873, sha256: "d72f8bc415771d70a03ce0bc5cb4d585ea1affb38d6c8177b44552915e5863b6" },
  features: { name: "nemo128.onnx", size: 138778, sha256: "52a876971ab68a567d3654ae5790234601146ca2808381204e00fdc5b99a3c07" },
  vocab: { name: "vocab.txt", size: 93939, sha256: "d58544679ea4bc6ac563d1f545eb7d474bd6cfa467f0a6e2c1dc1c7d37e3c35d" },
};

export const MODEL_BYTES = Object.values(FILES).reduce((sum, f) => sum + f.size, 0);

const fail = (code, message) => Object.assign(new Error(message), { code });

async function directory() {
  const root = await navigator.storage.getDirectory();
  return root.getDirectoryHandle("parakeet-tdt-0.6b-v3", { create: true });
}

async function sizeOf(dir, name) {
  try {
    return (await (await dir.getFileHandle(name)).getFile()).size;
  } catch {
    return -1;
  }
}

// Un archivo solo pierde el sufijo .part cuando su huella es correcta.
export async function hasModel() {
  const dir = await directory();
  for (const file of Object.values(FILES)) if ((await sizeOf(dir, file.name)) !== file.size) return false;
  return true;
}

async function downloadFile(dir, file, onBytes) {
  const handle = await dir.getFileHandle(`${file.name}.part`, { create: true });
  const access = await handle.createSyncAccessHandle();
  try {
    let offset = access.getSize();
    if (offset > file.size) access.truncate((offset = 0));
    if (offset < file.size) {
      const response = await fetch(BASE + file.name, {
        credentials: "omit",
        referrerPolicy: "no-referrer",
        cache: "no-store",
        headers: offset ? { Range: `bytes=${offset}-` } : {},
      });
      if (!response.ok) throw fail("download", `HTTP ${response.status}`);
      if (offset && response.status !== 206) access.truncate((offset = 0));
      onBytes(offset);
      for await (const chunk of response.body) {
        access.write(chunk, { at: offset });
        offset += chunk.byteLength;
        onBytes(offset);
      }
    }
    access.flush();
    if (offset !== file.size) throw fail("download", "descarga incompleta");
    const bytes = new Uint8Array(file.size);
    access.read(bytes, { at: 0 });
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)).toHex();
    if (digest !== file.sha256) {
      access.truncate(0);
      throw fail("download", "la huella del modelo no coincide");
    }
  } catch (err) {
    if (err.name === "QuotaExceededError") throw fail("space", err.message);
    throw err.code && typeof err.code === "string" ? err : fail("download", String(err.message));
  } finally {
    access.close();
  }
  await handle.move(file.name);
}

export async function downloadModel(onProgress) {
  const dir = await directory();
  let before = 0;
  let lastReport = 0;
  for (const file of Object.values(FILES)) {
    if ((await sizeOf(dir, file.name)) !== file.size) {
      await downloadFile(dir, file, (bytes) => {
        const now = performance.now();
        if (now - lastReport < 250) return;
        lastReport = now;
        onProgress(before + bytes);
      });
    }
    before += file.size;
    onProgress(before);
  }
}

export async function readModel() {
  const dir = await directory();
  const file = async ({ name }) => (await dir.getFileHandle(name)).getFile();
  const bytes = async (f) => new Uint8Array(await (await file(f)).arrayBuffer());
  return {
    encoder: await bytes(FILES.encoder),
    decoder: await bytes(FILES.decoder),
    features: await bytes(FILES.features),
    vocab: await (await file(FILES.vocab)).text(),
  };
}
