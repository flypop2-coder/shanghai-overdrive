import * as T from 'three';
import { mapAsset } from './course.js';

// Site photograph and paving description by the Shanghai Forestry Station:
// https://m.thepaper.cn/newsDetail_forward_13890050
// Both maps are local albedos. The wave uses unjointed samples of the game's
// CC0 granite_tile_03 scan, cut into small grey sets in two tonal families.
// https://polyhaven.com/a/granite_tile_03
// The entrance wall uses the CC0 Terrazzo001 aggregate, toned to the light
// binder in the photograph. Stone and chip dimensions are visual estimates.
// https://ambientcg.com/view?id=Terrazzo001
export function createNorthBundParkMaterials() {
  const loader = new T.TextureLoader();
  function stone(name, file, width, length, roughness) {
    const map = loader.load(mapAsset('assets/streets/' + file));
    map.name = name;
    map.colorSpace = T.SRGBColorSpace;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.repeat.set(1 / width, 1 / length);
    map.anisotropy = 4;
    return new T.MeshStandardMaterial({name, map, roughness, side:T.DoubleSide});
  }
  // The mesh carries UVs in metres, transverse and longitudinal to the walk.
  return {
    paving: stone('北外滩主园路 · 深浅灰花岗岩', 'north-bund-granite-wave.webp', 3.2, 6.4, .94),
    terrazzo: stone('入口景墙 · 白水磨石', 'north-bund-terrazzo.webp', .48, .48, .78),
  };
}
