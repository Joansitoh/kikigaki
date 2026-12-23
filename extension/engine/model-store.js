// Downloads each model once, checks its hash and keeps it in the extension's
// private storage. Along with updates.js, all that is requested from the Internet.
import { MODELS } from "./models.js";

export const modelBytes = (id) => Object.values(MODELS[id].files).reduce((sum, file) => sum + file.size, 0);

const fail = (code, message) => Object.assign(new Error(message), { code });

async function directory(id) {
  const root = await navigator.storage.getDirectory();
  return root.getDirectoryHandle(MODELS[id].folder, { create: true });
}

async function sizeOf(dir, name) {
  try {
    return (await (await dir.getFileHandle(name)).getFile()).size;
  } catch {
    return -1;
  }
}

// A file only loses its .part suffix once its hash is correct.
export async function hasModel(id) {
  const dir = await directory(id);
  for (const file of Object.values(MODELS[id].files)) if ((await sizeOf(dir, file.name)) !== file.size) return false;
  return true;
}

// What it takes on disk, unfinished downloads included.
export async function storedBytes(id) {
  let bytes = 0;
  for await (const handle of (await directory(id)).values()) bytes += (await handle.getFile()).size;
  return bytes;
}

export async function deleteModel(id) {
  const root = await navigator.storage.getDirectory();
  await root.removeEntry(MODELS[id].folder, { recursive: true });
}

async function downloadFile(dir, base, file, onBytes) {
  const handle = await dir.getFileHandle(`${file.name}.part`, { create: true });
  const access = await handle.createSyncAccessHandle();
  try {
    let offset = access.getSize();
    if (offset > file.size) access.truncate((offset = 0));
    if (offset < file.size) {
      const response = await fetch(base + file.name, {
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
    if (offset !== file.size) throw fail("download", "incomplete download");
    const bytes = new Uint8Array(file.size);
    access.read(bytes, { at: 0 });
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)).toHex();
    if (digest !== file.sha256) {
      access.truncate(0);
      throw fail("download", "model hash mismatch");
    }
  } catch (err) {
    if (err.name === "QuotaExceededError") throw fail("space", err.message);
    throw err.code && typeof err.code === "string" ? err : fail("download", String(err.message));
  } finally {
    access.close();
  }
  await handle.move(file.name);
}

export async function downloadModel(id, onProgress) {
  const { base, files } = MODELS[id];
  const dir = await directory(id);
  let before = 0;
  let lastReport = 0;
  for (const file of Object.values(files)) {
    if ((await sizeOf(dir, file.name)) !== file.size) {
      await downloadFile(dir, base, file, (bytes) => {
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

export async function readModel(id) {
  const { files, features } = MODELS[id];
  const dir = await directory(id);
  const file = async ({ name }) => (await dir.getFileHandle(name)).getFile();
  const bytes = async (source) => new Uint8Array(await source.arrayBuffer());
  return {
    encoder: await bytes(await file(files.encoder)),
    decoder: await bytes(await file(files.decoder)),
    features: await bytes(await fetch(new URL(`../vendor/onnx-asr/${features}`, import.meta.url))),
    vocab: await (await file(files.vocab)).text(),
  };
}
