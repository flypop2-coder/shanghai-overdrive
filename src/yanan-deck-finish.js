// Yan'an elevated mainline, up to the Hongxu Rd off-ramp. The retained
// thickness and 36 m support grid match pier-clearance.js, not a new survey.
// Fascia reference: https://www.thepaper.cn/newsDetail_forward_13042478
// Planting: https://lhsr.sh.gov.cn/ywdt/20220804/b270ab19-41de-44e5-81ea-b41edf2383b8.html
export const yananMainline = (course, mid) =>
  course.id === 'yanan-central' && mid < 10006.22;

// Linear albedo. Self-shaded returns and a darker band under the drip edge
// distinguish concrete from the metal planter even without shadow maps.
const toe = [.197,.19,.17], bevel = [.391,.376,.327];
const panels = [[.321,.309,.277],[.343,.328,.295],[.333,.319,.286]];
const joint = [.095,.093,.088], rail = [.125,.13,.124], drip = [.07,.072,.069];
const soffit = [.241,.229,.20], web = [.30,.28,.25], base = [.185,.179,.163];
const leaves = [[.045,.085,.024],[.059,.102,.031],[.042,.071,.021]];
const tips = [[.115,.188,.053],[.145,.197,.058],[.088,.158,.046]];
const privet = [.235,.287,.047], privetBase = [.109,.153,.038];
const lerp = (a,b,t) => [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, a[2]+(b[2]-a[2])*t];
const mix = (seed) => {
  const h = Math.imul(seed ^ (seed >>> 16), 0x45d9f3b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

function stripUV(from,to,strip){
  return [[from/5.6,strip],[to/5.6,strip],[to/5.6,strip+1],[from/5.6,strip+1]];
}

// Maintain the same 1.90 × 2.20 m clearance envelope as the traffic survey.
// Chamfers, cap and the dark bearing are all inset. The top follows grade.
export function yananPier(batch,p) {
  const h=p.y-.94, rise=p.grade || 0;
  const ring=(y,w,d,sloped=false)=>{
    const cut=.19;
    return [[-w+cut,-d],[w-cut,-d],[w,-d+cut],[w,d-cut],
      [w-cut,d],[-w+cut,d],[-w,d-cut],[-w,-d+cut]].map(([x,z])=>
      [p.x+x,y+(sloped ? rise*(p.tx*x+p.tz*z) : 0),p.z+z]);
  };
  let lower=ring(-.45,.95,1.1);
  const lift=(upper,color)=>{
    for(let i=0;i<8;i++){
      const j=(i+1)%8;
      batch.quad(lower[i],upper[i],upper[j],lower[j],color);
    }
    lower=upper;
  };
  const foot=Math.min(.92,h*.28);
  lift(ring(foot,.95,1.10),web);
  lift(ring(foot+.09,.82,.96),bevel);
  lift(ring(h-.82,.82,.96,true),panels[1]);
  lift(ring(h-.35,.95,1.10,true),soffit);
  lift(ring(h-.16,.95,1.10,true),panels[0]);
  lift(ring(h-.16,.78,.91,true),bevel);
  lift(ring(h+.02,.78,.91,true),joint);
}

// Split the wall itself at the formwork joint. No decals or coplanar faces.
// Road knots are <= 3 m apart. A panel cut can straddle two adjacent knots.
function panel(batch, a, b, c, d, tint, from, to) {
  const seam = Math.floor(to / 12) * 12;
  const end = seam + (seam % 36 ? .023 : .053);
  if (seam >= to || end <= from) {
    batch.quad(a,b,c,d,tint,stripUV(from,to,4));
    return;
  }
  const u = Math.max(0,(seam-from)/(to-from));
  const v = Math.min(1,(end-from)/(to-from));
  const x = lerp(a,b,u), y = lerp(d,c,u), p = lerp(a,b,v), q = lerp(d,c,v);
  if (u > 0) batch.quad(a,x,y,d,tint,stripUV(from,seam,4));
  batch.quad(x,p,q,y,joint);
  if (v < 1) batch.quad(p,b,c,q,tint,stripUV(end,to,4));
}

function crown(point,s,sign) {
  const n = Math.round(s * 16) + sign * 71;
  return point(.16 + .1*(mix(n)-.5), 1.39 + .121*mix(n+9));
}

function planter(batch, a, b, from, to, sign) {
  const seed = Math.floor((from+to)*12) + sign*193;
  const color = Math.floor(mix(seed)*3);
  const gold = from >= 1503.4 && from < 7716.15 && Math.floor(from / 5) % 3 === 2;
  // Anchor the crown to chainage, so adjacent streamed chunks meet exactly.
  const u = crown(a,from,sign), v = crown(b,to,sign);
  batch.quad(a(.132,1), b(.132,1), b(.049,1.14), a(.049,1.14),rail);
  const uv=stripUV(from,to,gold ? 6 : 2);
  batch.quad(a(.049,1.14), b(.049,1.14), v,u, gold ? privet : tips[color],uv);
  batch.quad(a(.277,1.139),b(.277,1.139),v,u, gold ? privetBase : leaves[color],uv);
  batch.quad(a(.277,1.139),b(.277,1.139),b(.28,1),a(.28,1),rail);
}

// The only geometry above y=0 is outside the surveyed edge. The median and
// the open mouths retain their existing owners. Nothing touches the asphalt
// apart from the line where the foot of a closed parapet meets the deck.
export function addYananDeck(batch, a,b, left,right,nl,nr, from,to, wallLeft,wallRight, ends) {
  if (to-from < .0001) return;
  const point = (p,edge,sign) => (x,h) => {
    const offset = edge + sign*x;
    return [p.x-p.tz*offset,p.y+h,p.z+p.tx*offset];
  };
  const tint = panels[Math.floor(mix(Math.floor((from+to)/24))*3)];
  function edge(sign, u,v, wall) {
    const p=point(a,u,sign), q=point(b,v,sign);
    const band=(x,y,X,Y,col)=>batch.quad(p(x,y),q(x,y),q(X,Y),p(X,Y),col);
    if (wall) {
      band(0,0,0,.17,toe);
      band(0,.17,.084,.414,bevel);
      panel(batch,p(.084,.414),q(.084,.414),q(.132,1),p(.132,1),tint,from,to);
      panel(batch,p(.28,1),q(.28,1),q(.28,-.17),p(.28,-.17),tint,from,to);
      band(.28,-.17,0,-.205,drip);
      planter(batch,p,q,from,to,sign);
      // Seal the cut through the concrete and trough at on/off ramps only,
      // never at a tile boundary in a continuous run.
      function close(point,s) {
        batch.quad(point(0,0),point(0,.17),point(.28,.17),point(.28,-.17),toe);
        batch.quad(point(0,.17),point(.084,.414),point(.28,.414),point(.28,.17),tint);
        batch.quad(point(.084,.414),point(.132,1),point(.28,1),point(.28,.414),tint);
        batch.quad(point(.132,1),point(.049,1.14),point(.277,1.139),point(.28,1),rail);
        batch.tri(point(.049,1.14),crown(point,s,sign),point(.277,1.139),leaves[0]);
        batch.tri(point(0,0),point(.28,-.17),point(0,-.205),toe);
      }
      if (ends?.(from,-1,sign)) close(p,from);
      if (ends?.(to,1,sign)) close(q,to);
    } else band(0,0,0,-.205,tint);
    // Cantilevered flange and the tapered outer web of the box girder.
    band(0,-.205,-1.18,-.395,soffit);
    band(-1.18,-.395,-1.39,-.94,web);
    return [p(-1.39,-.94),q(-1.39,-.94)];
  }
  const [x,y]=edge(-1,left,nl,wallLeft);
  const [u,v]=edge(1,right,nr,wallRight);
  batch.quad(x,y,v,u,base);
}
