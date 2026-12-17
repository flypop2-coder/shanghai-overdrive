// A chosen file stays in this browser. Store the Blob, never an expiring object URL.
let db;
async function database() {
  if (!db)
    db = new Promise((resolve, reject) => {
      const opening = indexedDB.open('shanghai-overdrive-music', 1);
      opening.onupgradeneeded = () => opening.result.createObjectStore('tracks');
      opening.onsuccess = () => resolve(opening.result);
      opening.onerror = () => reject(opening.error);
    }).catch((error) => {
      db = null;
      throw error;
    });
  return db;
}
export async function musicFile(id, file) {
  const store = await database();
  return new Promise((resolve, reject) => {
    const tx = store.transaction('tracks', file === undefined ? 'readonly' : 'readwrite');
    const table = tx.objectStore('tracks');
    const request =
      file === undefined
        ? id
          ? table.get(id)
          : table.getAllKeys()
        : file === null
          ? table.delete(id)
          : table.put(file, id);
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = tx.onerror = () => reject(tx.error ?? request.error);
  });
}

// A user's import and each downloadable edition have separate keys.
export const isBundled = track => Boolean(track.file || track.score);
export const canSaveRecording = track => Boolean(track.download || isBundled(track));

export function recordingKey(track) {
  if (track.score) return 'audio/score/' + track.score + '/' + track.id;
  if (track.download) return 'audio/download/' + track.download + '/' + track.bytes;
  return 'audio/' + track.file + '/' + track.bytes;
}

async function fetchRecording(track, onProgress) {
  const response = await fetch(track.download || 'assets/bgm/' + track.file);
  if (!response.ok) throw Error('音频下载失败');
  let body = response;
  if (track.download && onProgress && response.body && typeof TransformStream === 'function') {
    let received = 0, lastPercent = -1;
    body = new Response(response.body.pipeThrough(new TransformStream({
      transform(chunk, controller) {
        received += chunk.byteLength;
        const percent = Math.min(99, Math.floor(100 * received / track.bytes));
        if (percent !== lastPercent) onProgress(track, percent);
        lastPercent = percent;
        controller.enqueue(chunk);
      },
    })));
  }
  const blob = await body.blob();
  const header = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
  const signature = String.fromCharCode(...header);
  const valid = track.download ? signature.startsWith('fLaC') : signature.slice(4, 8) === 'ftyp';
  if (blob.size !== track.bytes || !valid)
    throw Error('音频下载不完整');
  // A typed Blob also plays on WebKit when a static host serves a generic
  // MIME type or does not implement the byte ranges requested by <audio>.
  return blob.slice(0, blob.size, track.download ? 'audio/flac' : 'audio/mp4');
}

export function recordingLibrary(onSaved, renderScore, onProgress) {
  const saved = new Set(), pending = new Map();
  async function cached(track) {
    const key = recordingKey(track);
    if (!saved.has(key)) return null;
    const file = await musicFile(key).catch(() => null);
    const valid = track.score ? file?.type === 'audio/wav' && file.size > 44 : file?.size === track.bytes;
    if (file && valid) return file;
    saved.delete(key);
    return null;
  }
  async function load(track, key) {
    const existing = await cached(track);
    if (existing) return {file:existing, retained:true};
    const file = track.score ? await renderScore(track.id) : await fetchRecording(track, onProgress);
    try { await musicFile(key, file); }
    catch { return {file, retained:false}; }
    saved.add(key);
    onSaved();
    return {file, retained:true};
  }
  function acquire(track) {
    const key = recordingKey(track);
    if (!pending.has(key)) pending.set(key, load(track, key).finally(() => pending.delete(key)));
    return pending.get(key);
  }
  return {
    saved, cached,
    acquire,
    async save(track) {
      if (!(await acquire(track)).retained) throw Error('本机存储不可用');
    },
  };
}
