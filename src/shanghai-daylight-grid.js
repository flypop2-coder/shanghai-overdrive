// Metres in the city coordinate frame. The same afternoon vector is
// used by the dynamic shadow camera and by the offline tower silhouettes.
export const citySun=[-89,146,85];
export const sunSlope=[citySun[0]/citySun[1],citySun[2]/citySun[1]];
export const lightExtent=[-1736,-3512,4096];
export const heightRange=676;
export const encodeCityHeight=h=>Math.round(255*Math.sqrt(Math.min(1,Math.max(0,h/heightRange))));

// A smaller, fully 3D field for the mutually visible tower facades.
// R8 texels store unsigned distance to the nearest piece of architecture.
// The coarse device profile covers exactly the same world volume.
export const mirrorVolume={
  lower:[-160,0,-1800], size:[1280,656,1280], maximum:96,
};
export function mirrorGrid(step){
  return mirrorVolume.size.map(d=>d/step);
}
