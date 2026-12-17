import {Batch,linear} from './city-geometry.js';
import {DoubleSide,MeshLambertMaterial} from 'three';
import {walkSurface} from './walk-surfaces.js';
import {publicRoom,steps} from './culture-finishes.js';
import {extendPath,edges,pt,frame,mix} from './pujiang-detail.js';
import {planting} from './river-planting.js';
import {station as p,readingLevel as y,cycleLevel,embankment,bankHeight,ridePath,jogPath,bankPath,gardenRooms} from './river-culture-sites.js';

export const wangCaptions=['望江驿','05','初心','公共卫生间','女','男','无障碍卫生间  母婴室','阅读角','滨江大道','漫步道','骑行道'];
const copper=0x9b5148,wood=0xc89460,cedar=0xad7549,pine=0xe6ba86,steel=0xb6b3a9,dark=0x544432;
const glow=0xffd797,slab=0xd0c8b9;
const rect=(a,b,c,d)=>p.rect(a,b,c,d);

function shelter(k,r){
  // Plan sections in station-local metres. The roof has two low inner
  // corners, a rising river edge and a three-sided opening into the lobby.
  const a=[-.09,-.23,4.61],b=[16.03,-.23,3.73],c=[16.03,10.78,3.61],d=[-.09,10.78,4.19];
  const l=[5.43,1.63,3.48],m=[9.69,2.96,3.07],h=[11.58,1.58,3.31],e=[9.69,10.78,2.56];
  const point=(q,dh=0)=>pt(p(q[0],q[1]),y+q[2]+dh);
  const lerp=(a,b,t)=>a.map((s,j)=>s+t*(b[j]-s));
  const planes=[];
  function face(A,B,C,D,n,fan=false){
    for(let j=0;j<n;j++){
      const f=u=>[lerp(A,B,u),lerp(D,C,u)];
      const [a,b]=f(j/n),[c,d]=f((j+1)/n);
      planes.push([a,c,d],[a,d,b]);
      k.solid.quad(point(a),point(c),point(d),point(b),linear(j%3?copper:0x9e544b));
      r.wood.quad(point(a,-.13),point(c,-.13),point(d,-.13),point(b,-.13),linear(j%3?wood:0xbf8e63));
      const P=p(...a),Q=p(...b);
      k.tube(P,Q,y+a[2]+.013,y+b[2]+.013,.016,0x693432,k.solid,4);
      // The radial laminated rafters are rectangular in section.
      const f0=frame(P,Q),L=f0.lengthM;
      const rim=(s,t,w)=>pt(f0(s,t),y+(s===0?a[2]:b[2])-w);
      for(const side of [-.052,.052])r.wood.quad(rim(0,side,.12),rim(L,side,.12),rim(L,side,.39),rim(0,side,.39),linear(cedar));
      r.wood.quad(rim(0,-.052,.39),rim(L,-.052,.39),rim(L,.052,.39),rim(0,.052,.39),linear(pine));
      if(fan&&j%2===0)k.tube(P,Q,y+a[2]-.386,y+b[2]-.386,.013,glow,k.lights,4);
    }
  }
  face(a,b,h,l,26,true);
  face(a,d,e,m,18);face(b,c,e,m,17);
  for(const [A,B,C] of [[a,l,m],[b,h,m]]){
    planes.push([A,B,C]);
    k.solid.tri(point(A),point(B),point(C),linear(copper));
    r.wood.tri(point(C,-.13),point(B,-.13),point(A,-.13),linear(pine));
  }
  // Intersect each transom with the actual folded soffit, including the
  // triangular skylight, so the glazing never ends in mid-air.
  planes.push([l,h,m]);
  function ceiling([x,z]){
    for(const [a,b,c] of planes){
      const u=b[0]-a[0],v=b[1]-a[1],w=c[0]-a[0],t=c[1]-a[1],det=u*t-v*w;
      if(Math.abs(det)<.00001)continue;
      const s=((x-a[0])*t-(z-a[1])*w)/det,r=(u*(z-a[1])-v*(x-a[0]))/det;
      if(Math.min(s,r,1-s-r)>-.0001)return y+a[2]+s*(b[2]-a[2])+r*(c[2]-a[2])-.127;
    }
    return y+2.66;
  }
  for(const [a,b,base,n,closed] of [
    [[1.46,.51],[8.84,.51],2.82,8],[[1.46,.51],[1.46,7.2],2.89,7],
    [[1.46,7.2],[5.64,7.52],2.67,4],[[8.84,.51],[8.84,2.82],2.5,2],
    [[10.76,.26],[15.93,-.16],2.68,5,true],[[15.93,-.16],[15.93,10.21],2.68,9,true],
    [[15.93,10.21],[10.76,10.21],2.68,5,true],[[8.84,2.82],[8.84,10.51],2.31,7,true],
    [[5.64,2.82],[5.64,10.51],2.37,7,true],[[5.64,2.82],[8.84,2.82],2.37,4,true]
  ]){
    for(let j=0;j<n;j++){
      const u=mix(a,b,j/n),v=mix(a,b,(j+1)/n),s=p(...u),t=p(...v);
      const y0=ceiling(u),y1=ceiling(v);
      const batch=closed?r.wood:r.panes;
      batch.quad(pt(s,y+base-.05),pt(t,y+base-.05),pt(t,y1),pt(s,y0),linear(closed?cedar:0x84a6b0));
      k.tube(s,t,y0-.038,y1-.038,.044,closed?wood:steel);
      if(y0>y+base+.05)k.tube(s,s,y+base-.03,y0,.032,closed?cedar:steel);
    }
  }
  r.panes.tri(point(l),point(h),point(m),linear(0xddf6ff));
  r.wood.quad(point([0,10.5,3.55]),point([8.83,10.5,2.19]),point([8.83,10.5,2.66]),point([0,10.5,4.1]),linear(copper));
  k.solid.quad(point([0,10.5,3.55]),point([0,8.42,3.55]),point([0,8.42,4.07]),point([0,10.5,4.16]),linear(copper));
  k.face(r.wood,p(5.64,10.53),p(8.83,10.53),y,2.26,copper);
  for(const [A,B] of [[a,b],[b,c],[c,e],[e,d],[d,a],[l,h],[h,m],[m,l],[m,e],[l,a],[h,b]]){
    k.solid.quad(point(A),point(B),point(B,-.26),point(A,-.26),linear(copper));
    k.tube(p(...A),p(...B),y+A[2]-.28,y+B[2]-.28,.062,cedar,r.wood,4);
  }
}

function pavilion(k,r,buildings){
  const wall=(a,b,h=2.52,col=wood,Y=y)=>{
    const f=frame(a,b),n=Math.ceil(f.lengthM/.148);
    k.face(r.wood,a,b,Y,h,col);
    k.face(k.walls,a,b,Y,h,0xffffff);
    for(let j=0;j<=n;j++)k.tube(f(j*f.lengthM/n),f(j*f.lengthM/n),Y,Y+h,.009,0x724935,k.solid,4);
  };
  const glass=(a,b,n,H=2.67)=>{
    r.screen(a,b,y,H,n);
    for(const h of [0,H-.092])k.beam(a,b,y+h,.12,.1,steel);
    k.beam(a,b,y+H,.14,.048,glow);
  };
  // West reading room, north window bench and stair enclosure. Both
  // published openings onto the timber platform remain passable.
  for(const deck of [rect(0,-2.91,15.94,1.78),rect(0,1.78,8.83,10.56)]){
    k.block(deck,1.78,.65,0x756252);
    k.floor(deck,y,0xc5956a);
  }
  k.floor(rect(8.83,3.23,10.82,10.56),cycleLevel,slab);
  for(let j=0;j<109;j++){
    const v=-2.85+j*.123;
    k.beam(p(.01,v),p(v<1.78?15.92:8.83,v),y+.002,.008,.005,0x734c36);
  }
  steps(k,p(9.79,3.24),p(9.79,1.78),cycleLevel,y,1.92,4,wood);
  steps(k,p(9.79,-4.51),p(9.79,-2.91),cycleLevel,y,1.91,4,wood);
  steps(k,p(-1.58,9.71),p(0,9.71),cycleLevel,y,1.72,4,wood);
  k.beam(p(0,-2.96),p(15.94,-2.96),y-.14,.1,.142,wood);
  k.face(k.lights,p(0,-2.98),p(15.94,-2.98),y-.18,.034,glow);
  wall(p(5.64,10.51),p(5.64,2.82));
  wall(p(5.64,2.82),p(8.84,2.82));
  wall(p(8.84,2.82),p(8.84,10.51),2.26);
  k.block(rect(5.64,2.82,8.84,10.51),y,2.32,wood,r.wood);
  buildings.push({ring:rect(5.64,2.82,8.84,10.51),base:1.8,height:y+2.4});
  glass(p(1.46,.51),p(7.19,.51),6,2.82);
  glass(p(8.37,.51),p(8.84,.51),1,2.66);
  glass(p(8.84,.51),p(8.84,2.82),2,2.5);
  glass(p(1.46,.51),p(1.46,7.2),7,2.89);
  glass(p(1.46,7.2),p(2.27,7.26),1);
  glass(p(3.48,7.36),p(5.64,7.52),2);
  for(const [a,b] of [[p(8.37,.51),p(8.37,1.63)],[p(2.27,7.26),p(2.27,6.16)]]){
    glass(a,b,1,2.38);k.tube(b,b,y+.92,y+1.36,.023,dark);
  }
  // Timber portal on the west side and folded copper south wall.
  k.face(r.wood,p(0,10.5),p(0,8.42),y+2.39,1.44,copper);
  wall(p(0,10.5),p(1.74,10.5),3.73,copper);
  wall(p(6.47,10.5),p(8.83,10.5),2.31,copper);
  r.wood.quad(pt(p(1.68,10.5),y+2.73),pt(p(6.48,10.5),y+1.99),
    pt(p(6.48,10.5),y+2.95),pt(p(1.68,10.5),y+3.75),linear(copper));
  k.beam(p(.57,10.57),p(1.53,10.57),y+2.07,.096,1.31,0x8c4b3d);
  k.sign(p(.69,10.64),p(1.42,10.64),y+2.45,.57,1);
  for(let u=1.49;u<7;u+=.67)k.beam(p(u,-.025),p(u+.61,-.025),y+.415,.44,.093,wood);
  for(let u=1.56;u<7;u+=1.1)k.box(p(u,.12),y+.03,.095,.29,.4,dark);
  // Shelves and the early household objects described at the 初心 stop.
  for(const [u,v,a,b] of [[1.76,1.68,3.76,5.96],[4.57,3.11,5.57,5.02],[5.14,5.12,5.6,7.34],[1.54,.04,6.98,.27]]){
    edges(rect(u,v,a,b),(a,b)=>k.face(k.walls,a,b,y,.91,0xffffff));
  }
  wall(p(5.62,5.7),p(5.62,7.5),2.55);
  for(let j=0;j<5;j++){
    k.beam(p(5.37,5.11),p(5.37,7.31),y+.21+j*.373,.41,.045,cedar);
    for(let m=0;m<20;m++){
      const z=5.21+m*.103;
      k.beam(p(5.37,z),p(5.37,z+.087),y+.255+j*.373,.31,.19+.024*((m+j*5)%5),
        [0xa43a2c,0xdeb873,0x314e60,0xa4764c,0x647b66][(m*j+m+3)%5]);
    }
  }
  k.beam(p(5.13,3.25),p(5.13,3.96),y,.73,1.49,0x95b5a9);
  k.beam(p(4.746,3.25),p(4.746,3.96),y+1.081,.042,.043,dark);
  k.beam(p(4.76,3.81),p(4.76,3.9),y+.67,.08,.33,steel);
  k.beam(p(6.04,2.77),p(8.29,2.77),y+1,.11,1.02,0x913325);
  k.sign(p(7.86,2.69),p(6.46,2.69),y+1.18,.66,2);
  k.beam(p(2.81,1.89),p(2.81,5.65),y+.73,.88,.083,0x885633);
  for(let i=0;i<3;i++){
    const v=2.13+i*1.34;
    k.beam(p(2.71,v),p(2.71,v+.38),y+.814,.316,.022,0x8f3526);
    k.beam(p(2.71,v+.01),p(2.71,v+.37),y+.837,.29,.028,0xefe0bc);
    k.beam(p(2.71,v),p(2.71,v+.38),y+.866,.316,.013,[0x355967,0x8f3420,0x455848][i]);
    for(let j=0;j<3;j++)k.beam(p(2.71,v+.07+.024*j),p(2.71,v+.079+.024*j),y+.88,.163,.004,0xd5b261);
  }
  for(const s of [-1,1])for(let j=0;j<4;j++){
    const u=2.81+s*.724,v=2.3+j*.94;
    k.beam(p(u,v-.22),p(u,v+.22),y+.44,.48,.09,0xca9e64);
    k.beam(p(u+s*.223,v-.22),p(u+s*.223,v+.22),y+.51,.057,.43,0xad7d51);
    for(const dir of [-1,1])k.box(p(u,v+dir*.178),y,.077,.072,.45,dark);
  }
  for(const v of [2.12,3.73,5.45])k.box(p(2.81,v),y,.23,.25,.75,dark);
  const show=frame(p(4.97,4.19),p(4.97,5.06));
  k.beam(show(0),show(1),y+.74,.48,.053,wood);
  for(const s of [.09,.93])k.box(show(s),y,.14,.23,.74,dark);
  k.beam(show(.11),show(.84),y+.8,.25,.055,dark);
  for(let i=0;i<16;i++){
    const at=j=>[Math.sin(j*Math.PI/8)*.129,Math.cos(j*Math.PI/8)*.129];
    const [a,b]=at(i),[c,d]=at(i+1);
    k.tube(p(4.97+a,4.34),p(4.97+c,4.34),y+1.08+b,y+1.08+d,.016,dark);
  }
  k.box(show(.22),y+.83,.13,.14,.25,dark);
  k.beam(show(.19),show(.71),y+1.04,.15,.104,dark);
  k.box(show(.71),y+.943,.096,.092,.15,dark);
  // Eastern service core and signage; the public passage is between the
  // cores, clear of the step flight and both ends of the roof opening.
  const toilet=p.path([[10.76,.26],[15.93,-.65],[15.93,10.21],[10.76,10.21]]);
  k.block(toilet,cycleLevel,3.24,wood,r.wood);
  edges(toilet,(a,b)=>wall(a,b,3.28,wood,cycleLevel));
  buildings.push({ring:toilet,base:cycleLevel,height:cycleLevel+3.27});
  for(const [z,id] of [[2.04,4],[4.63,6],[7.6,5]]){
    k.beam(p(10.71,z-.46),p(10.71,z+.46),cycleLevel,.1,2.22,0x865333);
    k.beam(p(10.65,z-.38),p(10.65,z+.38),cycleLevel+1.44,.028,.34,0x402d20);
    k.sign(p(10.62,z-.34),p(10.62,z+.34),cycleLevel+1.53,.16,id);
  }
  k.face(k.lights,p(6.21,2.69),p(8.22,2.69),y+2.16,.022,glow);
  k.beam(p(5.88,2.49),p(8.34,2.49),y+2.19,.32,.053,cedar);
  k.beam(p(10.89,-.11),p(15.74,-.95),y+1.09,.13,1.025,0x6f4124);
  k.sign(p(15.5,-1.064),p(11.12,-.307),y+1.23,.73,0);
  k.sign(p(11.45,10.27),p(13.69,10.27),y+1.3,.39,3,0x403629);
  shelter(k,r);
}

function landscape(k,plants,buildings){
  const grass=new Batch();
  const us=[-146,-140,-118,-98,-78,-63,-50,-25,0,17,20,23,26,29,46,62];
  const vs=[-30,-29,-25,-21,-17,-13,-8,0,9,17,21.7,25,28.9,31];
  const at=(u,v)=>pt(p(u,v),embankment(u,v));
  for(let i=1;i<us.length;i++)for(let j=1;j<vs.length;j++){
    const a=us[i-1],b=us[i],c=vs[j-1],d=vs[j];
    grass.quad(at(a,c),at(a,d),at(b,d),at(b,c),linear(0x689554),
      [[a/6,c/6],[a/6,d/6],[b/6,d/6],[b/6,c/6]]);
  }
  // Sample both sides of every trail independently, particularly at the
  // short eastern transition into the cycle lane under Hui Bridge.
  function ribbon(path,w,col,dy,striped=false){
    for(let i=1;i<path.length;i++){
      const f=frame(path[i-1],path[i]),l=f.lengthM,n=Math.ceil(l/1.24);
      const vertex=(u,v)=>{
        const q=f(u,v);
        return pt(q,bankHeight(...q)+dy);
      };
      for(let j=0;j<n;j++){
        const a=l*j/n,b=l*(j+1)/n;
        for(const v of [-w/2,0])k.deck.quad(vertex(a,v),vertex(a,v+w/2),vertex(b,v+w/2),vertex(b,v),linear(col),
          [[a/5,v/5],[a/5,(v+w/2)/5],[b/5,(v+w/2)/5],[b/5,v/5]]);
        if(striped&&j%3===1)k.deck.quad(vertex(a,-.034),vertex(a,.034),vertex(b,.034),vertex(b,-.034),linear(0xffffff));
      }
      if(i>1){
        const u=path[i-1],g=frame(path[i-2],u);
        for(const v of [-w/2,w/2]){
          const e=g(g.lengthM,v);
          k.deck.tri(vertex(0,0),vertex(0,v),pt(e,bankHeight(...e)+dy),linear(col));
        }
      }
    }
  }
  k.ribbon(extendPath(bankPath,.19),8.9,.146,0xb09076);
  ribbon(extendPath(jogPath,.19),3.63,0xb45141,.105);
  ribbon(extendPath(ridePath,.19),4.03,0x525963,.15,true);
  for(const b of [p.path([[47.7,-24.4],[48,-33.8]]),p.path([[9.8,-4.46],[9.8,-29.6]]),
    p.path([[-32,-23.4],[-15,-8.9],[-2,1.4],[0,1.4]]),p.path([[16,1.2],[30.3,3.2],[47.7,-24.4]])])ribbon(b,2.18,0xe5d2b6,.103);
  k.floor(rect(-2,10.54,17.85,14.12),cycleLevel,slab);
  k.floor(rect(-2,8.8,.01,10.56),cycleLevel,slab);
  k.floor(rect(16,-.14,18.27,10.56),cycleLevel,slab);
  k.floor(rect(8.4,-5.6,11.1,-4.51),cycleLevel,slab);
  steps(k,p(9.9,28.9),p(9.9,21.7),.155,cycleLevel,2.48,12,slab,true);
  k.floor(rect(8.6,28.9,11.2,38.8),.155,slab);
  k.floor(rect(8.67,18.1,11.13,21.7),cycleLevel,slab);
  const edge=p.path([[-132,-39.7],[-90,-39.7],[-26,-39.7],[35,-39.1],[62,-38.8]]);
  // Keep a continuous coping down to the neighbouring dock (same shoreline).
  k.railing(edge,.122);
  for(let j=1;j<edge.length;j++){
    const a=edge[j-1],b=edge[j],f=frame(a,b);
    k.face(k.stone,a,b,-2.97,3.09,0x88847d);
    k.floor([a,b,f(f.lengthM,2.92),f(0,2.92)],.14,0xbda287);
  }
  for(let i=-118;i<=58;i+=18.75){
    const q=p(i,-28.82);
    k.tube(q,q,.1,4.36,.071,dark);
    k.beam(p(i,-29.6),p(i,-28.78),4.25,.19,.127,dark);
    k.face(k.lights,p(i,-29.6),p(i,-28.91),4.17,.072,glow);
    if(Math.abs(i-9.9)>4)k.bench(p(i+3.61,-29.34),p(i+1.24,-29.34),.15);
  }
  for(const ring of gardenRooms){
    const base=1.83,h=5.97;
    k.block(ring,base,h-base,0x424c4b,k.solid);
    buildings.push({ring,height:h+.24,base:1.53});
    edges(ring,(a,b)=>{
      k.beam(a,b,h,.61,.22,0x717477);
      const f=frame(a,b),n=Math.ceil(f.lengthM/1.36);
      k.face(k.glass,f(0,.06),f(f.lengthM,.06),base+.6,2.72,0x779599);
      for(let j=0;j<n;j++){
        const s=f.lengthM*j/n;
        k.beam(f(s,-.19),f(s,.19),base,.078,h-base,0x857564);
      }
    });
  }
  for(const [u,v] of [[-10,-12],[-16,5],[-13,11],[1,24],[6,27],[15,24],[19,9],[-43,-10],[-78,10],[-75,-6]]){
    for(let j=0;j<23;j++){
      const q=p(u+(plants.rand()-.5)*5.1,v+(plants.rand()-.5)*4);
      plants.leaf(q,bankHeight(...q)+.31,.59+plants.rand()*.41,.53,[0x325036,0x57723d,0x65844a][j%3]);
    }
  }
  // Flower strips leave the four stair landings and the west side clear.
  for(const [x,z,w,d] of [[-2.6,-5.2,10.93,2.03],[11,-5.2,6.1,2.03],[-3.1,-2.8,2.79,9.7],
      [.12,11.46,7.71,2.05],[18.63,5.5,2.03,6.48]]){
    for(let i=0;i<w*d*4.1;i++){
      const q=p(x+w*plants.rand(),z+d*plants.rand()),h=bankHeight(...q);
      plants.leaf(q,h+.165,.39,.24,0x395632);
      for(let j=0;j<4;j++)plants.bloom([q[0]+plants.rand()*.51-.25,q[1]+plants.rand()*.42-.21],h+.377,
        .058+.037*plants.rand(),[0xe9c044,0xba382a,0xf5dc6a][(i+j)%3]);
    }
  }
  return grass;
}
export function wangjiangStation(k,night,lawn){
  const r=publicRoom(k),buildings=[],plants=planting(1605);
  const grass=landscape(k,plants,buildings);
  pavilion(k,r,buildings);
  const model=r.install(k.finish(night,false),night,p(7,3),14);
  model.buildings=buildings;
  const turf=grass.mesh(lawn??new MeshLambertMaterial({side:DoubleSide,vertexColors:true}));
  turf.name='望江驿 · 滨江堤坡';turf.receiveShadow=true;
  model.group.add(walkSurface(turf,'grass'));
  const lights=plants.install(model),change=model.setNight,release=model.release;
  model.setNight=value=>{change(value);lights(value);};
  model.setNight(night);
  if(!lawn)model.release=()=>{turf.material.dispose();release();};
  return model;
}
