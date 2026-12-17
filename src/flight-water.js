import { BufferGeometry, Float32BufferAttribute, Group, Mesh, ShapeUtils, Vector2 } from 'three';
import { waterTest } from './flight.js';
import { cityJSON } from './city-network.js';
import { waterMaterial } from './river-material.js';
import { prepareWaterSurface } from './tidal-water-surface.js';

export function mergeBlockWater(base, supplement) {
  if (!supplement) return base;
  if (base.size !== supplement.size) throw Error('水域图层分块尺寸不匹配');
  const tiles = { ...base.tiles };
  for (const [key, polygons] of Object.entries(supplement.tiles)) {
    tiles[key] = tiles[key] ? tiles[key].concat(polygons) : polygons;
  }
  return { ...base, tiles };
}

let survey;
export function loadFlightWater() {
  return survey ??= Promise.all([
    cityJSON('flight-water.json.gz'),
    cityJSON('blocks/water.json.gz').catch(error => {
      console.warn('补充水域暂未载入', error);
      return null;
    }),
  ]).then(([base, supplement]) => mergeBlockWater(base, supplement)).catch(error => {
    survey = null;
    throw error;
  });
}

// Keep the coastlines and the flight controller on the same survey throughout
// a flight. Larger render blocks can be frustum-culled without unloading water.
export function createFlightWater({ size, tiles }, night) {
  const group = new Group();
  const blocks = new Map(), contains = new Map();
  group.name = '上海飞行水域';
  const material = waterMaterial(night);
  // Satellite terrain lies just 20 cm beneath the river. At long range those
  // depths can quantize together. Draw surveyed water over the basemap first,
  // writing its actual depth for all subsequent bridges, boats and buildings.
  for (const [key, polygons] of Object.entries(tiles)) {
    contains.set(key, waterTest(polygons));
    const [x, z] = key.split('_').map(Number);
    const region = Math.floor(x / 4) + '_' + Math.floor(z / 4);
    if (!blocks.has(region)) blocks.set(region, { positions: [], indices: [] });
    const { positions, indices } = blocks.get(region);
    for (const [outer, holes] of polygons) {
      const rings = [outer, ...holes].map(points => points.map(([x, z]) => new Vector2(x, z)));
      const faces = ShapeUtils.triangulateShape(rings[0], rings.slice(1));
      const offset = positions.length / 3;
      for (const ring of rings) for (const point of ring) positions.push(point.x, -0.23, point.y);
      for (const [a, b, c] of faces) indices.push(offset + c, offset + b, offset + a);
    }
  }
  for (const { positions, indices } of blocks.values()) {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    const surface = new Mesh(geometry, material);
    group.add(prepareWaterSurface(surface));
  }
  return {
    group,
    waterAt(x, z) {
      const key = Math.floor(x / size) + '_' + Math.floor(z / size);
      return contains.get(key)?.(x, z) ?? false;
    },
    update(seconds) { material.uniforms.clock.value = seconds; },
    setNight(night) { material.uniforms.night.value = night ? 1 : 0; },
    dispose() {
      group.removeFromParent();
      for (const surface of group.children) surface.geometry.dispose();
      material.dispose();
    },
  };
}
