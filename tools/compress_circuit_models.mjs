// Preserve every source vertex, index, material and scene node. Use a
// byte-for-byte round trip through the same decoder shipped to the browser.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { MeshoptEncoder } from 'meshoptimizer/encoder';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const directory = new URL('../dist/assets/routes/shanghai-circuit/', import.meta.url);
const extension = 'EXT_meshopt_compression';
const aligned = n => Math.ceil(n / 4) * 4;

await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
// With no arguments this also updates the three circuit manifests. Other
// static landmarks use their existing catalog to publish the resulting hash.
const inputPaths=process.argv.slice(2);
const targets=inputPaths.length
  ? inputPaths.map(file=>({name:file,path:pathToFileURL(file)}))
  : ['core', 'infield', 'perimeter'].map(name=>({
    name,path:new URL('grand-prix-' + name + '.glb',directory),
    manifest:new URL('grand-prix-' + name + '.json',directory),
  }));
for (const {name,path,manifest} of targets) {
  const input = readFileSync(path);
  const jsonSize = input.readUInt32LE(12);
  const doc = JSON.parse(input.toString('utf8', 20, 20 + jsonSize));
  if (doc.extensionsRequired?.includes(extension)) continue;
  const source = input.subarray(28 + jsonSize);
  const chunks = [];
  let size = 0, decodedBytes = 0;
  const append = bytes => {
    const offset = size;
    chunks.push(bytes);
    size += bytes.length;
    const pad = aligned(size) - size;
    if (pad) chunks.push(Buffer.alloc(pad));
    size += pad;
    return offset;
  };
  for (const [i, view] of doc.bufferViews.entries()) {
    const start = view.byteOffset ?? 0;
    const bytes = source.subarray(start, start + view.byteLength);
    const accessor = doc.accessors.find(a => a.bufferView === i);
    if (!accessor) {
      // Embedded PNGs retain their original pixel data.
      view.byteOffset = append(bytes);
      continue;
    }
    const mode = view.target === 34963 ? 'INDICES' : 'ATTRIBUTES';
    // Packed vehicle geometry can share one view across hundreds of primitives.
    // Encode the entire original view, including each accessor's offset and padding.
    const stride = mode === 'INDICES' ? ({5123:2,5125:4}[accessor.componentType] ?? 0)
      : view.byteStride ?? view.byteLength / accessor.count;
    if (!Number.isInteger(stride) || stride < 1 || view.byteLength % stride ||
        (mode === 'ATTRIBUTES' && (stride % 4 || stride > 256))) {
      view.byteOffset = append(bytes);
      continue;
    }
    const count = view.byteLength / stride;
    const encoded = MeshoptEncoder.encodeGltfBuffer(bytes, count, stride, mode, 0);
    const decoded = Buffer.alloc(bytes.length);
    MeshoptDecoder.decodeGltfBuffer(decoded, count, stride, encoded, mode, 'NONE');
    if (!decoded.equals(bytes)) throw Error(path.pathname + ': round-trip mismatch in buffer view ' + i);
    view.extensions = { [extension]: {
      buffer: 0, byteOffset: append(encoded), byteLength: encoded.byteLength,
      byteStride: stride, count, mode, filter: 'NONE',
    }};
    view.buffer = 1;
    view.byteOffset = decodedBytes;
    decodedBytes += aligned(view.byteLength);
  }
  doc.extensionsUsed = [...(doc.extensionsUsed ?? []), extension];
  doc.extensionsRequired = [...(doc.extensionsRequired ?? []), extension];
  doc.buffers = [{ byteLength: size }, { byteLength: decodedBytes, extensions: { [extension]: { fallback: true } } }];
  const header = Buffer.from(JSON.stringify(doc));
  const bin = 20 + aligned(header.length);
  const output = Buffer.alloc(bin + 8 + size);
  output.write('glTF'); output.writeUInt32LE(2, 4); output.writeUInt32LE(output.length, 8);
  output.writeUInt32LE(bin - 20, 12); output.write('JSON', 16);
  output.fill(32, 20, bin); header.copy(output, 20);
  output.writeUInt32LE(size, bin); output.write('BIN\0', bin + 4);
  Buffer.concat(chunks, size).copy(output, bin + 8);
  writeFileSync(path, output);
  if (manifest) {
    const data = JSON.parse(readFileSync(manifest));
    data.sha256 = createHash('sha256').update(output).digest('hex');
    writeFileSync(manifest, JSON.stringify(data, null, 2) + '\n');
  }
  console.log(name, input.length, '→', output.length);
}
