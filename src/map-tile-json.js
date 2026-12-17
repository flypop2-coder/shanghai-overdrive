// Binary resources and JSON surveys share the same lossless transport.
// A CDN can have decoded the response already via Content-Encoding.
export async function surveyBytes(result) {
  const bytes = new Uint8Array(await result.arrayBuffer());
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes.buffer;
  if (typeof DecompressionStream === 'function') {
    const decoded = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Response(decoded).arrayBuffer();
  }
  const { gunzipSync } = await import('three/addons/libs/fflate.module.js');
  const raw = gunzipSync(bytes);
  return raw.byteOffset || raw.byteLength !== raw.buffer.byteLength ? raw.slice().buffer : raw.buffer;
}

export async function mapTileJSON(result, compressed) {
  return compressed ? JSON.parse(new TextDecoder().decode(await surveyBytes(result))) : result.json();
}

const packedSurveys = new Set(JSON.parse(
  globalThis.document?.getElementById?.('packed-road-surveys')?.textContent ?? '[]',
));

const packedModels = new Set(JSON.parse(
  globalThis.document?.getElementById?.('packed-models')?.textContent ?? '[]',
));

export function hostedMapAssetURL(url) {
  const path = url.split(/[?#]/, 1)[0];
  return (packedSurveys.has(path) || packedModels.has(path)) ? path + '.gz' + url.slice(path.length) : url;
}

export async function fetchSurveyBuffer(url, options) {
  const response = await fetch(hostedMapAssetURL(url), options);
  if (!response.ok) throw Error('资源读取失败 ' + url);
  return surveyBytes(response);
}

export async function fetchRoadSurvey(url, options) {
  const resource = hostedMapAssetURL(url);
  const response = await fetch(resource, options);
  if (!response.ok) throw Error('地图资料读取失败 ' + url);
  return mapTileJSON(response, resource !== url);
}
