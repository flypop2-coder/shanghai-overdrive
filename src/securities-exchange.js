import { flat, linear } from './city-geometry.js';

// The two end cores are separate ways. The hall and bridge ways overlap
// their end rectangles, which would otherwise draw two sets of windows.
export function exchangeSpan(building) {
  if (building.id !== 'w153273252' && building.id !== 'w1573409046') return building.poly;
  const [[ring]] = building.poly;
  return [[[ring[1], ring[2], ...ring.slice(5, 11)]]];
}

const enamel = linear('#d4dbdf'), shade = linear('#8c99a4');

// Silver cladding on the exposed bridge trusses. The straight west face
// spans the two inner corners. On the east the chords follow the bowed
// plan. Section sizes and diagonal spacing are reconstructed.
export function exchangeTrusses(batch, ring, low, high) {
  const mid = (low + high) / 2;
  const underside = { tri: (a,b,c,col) => batch.tri(c,b,a,col) };
  flat(underside, ring, low, shade);
  for (let i = 0; i < ring.length; i++) {
    if (i === 1 || i === ring.length - 1) continue;
    const [x,z] = ring[i], [u,v] = ring[i+1];
    const length = Math.hypot(u-x,v-z), dx = (u-x)/length, dz = (v-z)/length;
    const point = (s,y,d) => [x + dx*s - dz*d, y, z + dz*s + dx*d];
    function member(s,y,t,h,w,d) {
      const k = w / (2 * Math.hypot(s-t,y-h));
      const a = (h-y)*k, b = (s-t)*k;
      const ends = depth => [point(s-a,y-b,depth), point(t-a,h-b,depth),
        point(t+a,h+b,depth), point(s+a,y+b,depth)];
      const back = ends(.04), front = ends(d);
      batch.quad(...front, enamel);
      for (let j = 0; j < 4; j++) {
        const next = (j+1)%4;
        batch.quad(back[j], back[next], front[next], front[j], shade);
      }
    }
    for (const y of [low+.52,mid,high-.52]) member(0,y,length,y,1.04,.97);
    const n = Math.max(1, Math.round(length/20));
    for (let j = 0; j < n; j++) {
      const left = j*length/n, right = (j+1)*length/n;
      member(left,low,left,high,.86,.93);
      member(left,low+.5,right,high-.5,.87,.73);
      member(left,high-.5,right,low+.5,.87,.71);
    }
    if (!i) member(length,low,length,high,.86,.93);
  }
}
