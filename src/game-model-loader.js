import { FileLoader, LoaderUtils } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const packed = new Set(JSON.parse(globalThis.document?.getElementById?.('packed-models')?.textContent ?? '[]'));

// Hosted internal GLBs retain all their buffers and materials. A first layer of
// gzip also compresses the often large textual scene graph and meshopt streams.
export class GameModelLoader extends GLTFLoader {
  constructor(manager) {
    super(manager);
    this.setMeshoptDecoder(MeshoptDecoder);
  }

  async loadAsync(url, onProgress) {
    const path = url.split('?')[0];
    if (!packed.has(path)) return super.loadAsync(url, onProgress);
    const file = new FileLoader(this.manager).setResponseType('arraybuffer');
    const bytes = await file.loadAsync(path + '.gz' + url.slice(path.length), onProgress);
    const model=await decodeModelBuffer(bytes);
    return this.parseAsync(model, LoaderUtils.extractUrlBase(path));
  }
}

export async function decodeModelBuffer(bytes) {
  const header = new Uint8Array(bytes, 0, 2);
  let model = bytes;
  // A CDN may already have decoded Content-Encoding. Newer browsers can
  // inflate off the main thread; older devices use the bundled gzip reader.
  if (header[0] === 0x1f && header[1] === 0x8b) {
    if (typeof DecompressionStream === 'function') {
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      model = await new Response(stream).arrayBuffer();
    } else {
      const { gunzipSync } = await import('three/addons/libs/fflate.module.js');
      model = gunzipSync(new Uint8Array(bytes)).buffer;
    }
  }
  return model;
}
