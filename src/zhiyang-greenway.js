import {greenwayLights} from './greenway-lights.js';
import {CatmullRomCurve3,Vector3} from 'three';
import {Batch,linear} from './city-geometry.js';
import {joinedEdges} from './street-plan.js';
import {frame,len,mix,pt,circle} from './pujiang-detail.js';
import {planting} from './river-planting.js';
import {zhiyang as plan} from './zhiyang-site.js';
import {marina} from './zhiyang-marina.js';

const sand=0xd9cbb6, silver=0xbec2bc, tile=0xc6c3b9, dark=0x434745;
function curve(line,step=3){
  const c=new CatmullRomCurve3(line.map(([x,z])=>new Vector3(x,0,z)));
  return c.getSpacedPoints(Math.ceil(c.getLength()/step)).map(p=>[p.x,p.z]);
}

// Round only the last two metres at each bend on narrow park paths. The
// centreline between bends stays straight, including the route by the pool.
function fillet(line){
  const path=[line[0]];
  for(let i=1;i<line.length-1;i++){
    const p=line[i],near=q=>mix(p,q,Math.min(.38,2/len(p,q)));
    const a=near(line[i-1]),b=near(line[i+1]);
    for(let j=0;j<=4;j++){
      const t=j/4;
      path.push(mix(mix(a,p,t),mix(p,b,t),t));
    }
  }
  return [...path,line.at(-1)];
}

// The main corridor is split into a grey landward path and a red waterside
// track. At either end it narrows into the existing 2.4 m tile geometry.
function runningTrack(k,lamps){
  const {track}=plan;
  const path=[...curve(track.slice(0,11)),...curve(track.slice(11))];
  const width=([x])=>Math.min(6.4,2.4+Math.max(0,Math.min(x-374.85,1024-x))*.28);
  const y=([x])=>.036+.114*Math.min(1,Math.max(0,Math.min(x-374.85,1024-x)/9));
  // The mesh ends are oblique to the tile boundaries. Extend the landing
  // just beyond each seam to support a foot while its neighbour streams in.
  path.unshift([374.29,-2788.374]);
  path.push([1024.56,-2861.515]);
  const sides=joinedEdges(path,width);
  const bands=[0,.032,.53,.545,.968,1];
  const palette=[silver,dark,0xe1e1d5,0xa64135,silver].map(linear);
  const at=(e,t,h=0)=>pt(mix(e.right,e.left,t),y(e.p)+h);
  let station=0,next=7,light=19;
  for(let i=1;i<sides.length;i++){
    const a=sides[i-1],b=sides[i],f=frame(a.p,b.p),L=f.lengthM;
    for(let j=0;j<palette.length;j++){
      const l=bands[j],r=bands[j+1];
      k.solid.quad(at(a,l),at(a,r),at(b,r),at(b,l),palette[j]);
    }
    // A continuous support surface also spans the open water. Keep the
    // coloured overlay separate from the granite slab texture.
    k.deck.quad(at(a,0,-.009),at(a,1,-.009),at(b,1,-.009),at(b,0,-.009),palette[1]);
    if(station>=next&&L<6&&a.p[0]<1000){
      const q=(s,d)=>pt(f(s,d),.166);
      k.signs.quad(q(.1,1.06),q(.1,2.13),q(.68,2.13),q(.68,1.06),linear(0xf3e8d5),[[0,.30],[1,.30],[1,.40],[0,.40]]);
      const p=f(1.8,1.6);
      k.floor(circle(p,.085,9),.166,0xf3e8d5,k.solid);
      for(const [s,d,t,e] of [[1.67,1.58,1.36,1.67],[1.58,1.61,1.45,1.42],[1.55,1.62,1.42,1.82],[1.36,1.67,1.08,1.48],[1.36,1.67,1.1,1.82]])
        k.beam(f(s,d),f(t,e),.158,.053,.012,0xf3e8d5);
      next+=49;
    }
    if(station>=light&&L<6){
      const [x]=a.p;
      if(x<990&&Math.abs(x-524)>6&&Math.abs(x-672)>11&&Math.abs(x-821)>25){
        const p=f(0,-3.64),s=f(.2,-3.64);
        lamps.push([f(0,-1.78),9.3,.87]);
        k.box(p,0,.24,.24,1.02,0x504d44);k.box(p,.97,.144,.145,3.21,0x514f49);
        k.beam(p,f(0,-2.21),4.15,.16,.1,0x494846);
        k.face(k.lights,p,f(0,-2.26),4.08,.07,0xffdd98);
        k.face(k.lights,p,s,.81,.057,0xffdea6);
      }
      light+=23;
    }
    station+=L;
  }
  // West marina floating bridge. The banks follow the actual inlet corners,
  // leaving two open landings on the greenway.
  for(const side of ['right','left']){
    const i=path.findIndex(([x])=>x>=801.2);
    const a=sides[i][side],b=sides[i+1][side],f=frame(a,b);
    k.railing([f(3),f(f.lengthM-4)],.15,1.18);
    k.beam(a,b,-.43,.33,.579,0x615a50);
    k.face(k.lights,f(3),f(f.lengthM-4),.29,.042,0xffcf91);
  }
  const bridge=frame(track[10],track[11]);
  for(let s=1;s<39;s+=1.22)k.beam(bridge(s,-3.08),bridge(s,3.08),.15,.031,.006,0x5b4333);
  for(let s=6;s<36;s+=5.5)k.beam(bridge(s,-3.13),bridge(s,3.13),-.52,5.32,.6,0x404346);
}

function quays(k,lamps){
  const {bank,slip,pier,east,platform,westWalk,haiping,garden,links}=plan;
  // The narrow entrance by the garage stays open under the crossing.
  const a=[399.66,-2735.6],b=[411.2,-2738.4];
  // The ferry landing crosses the old simplified quay line. Keep the
  // railings on each side, leaving the passenger pontoon open at the gate.
  const westFront=[...bank.slice(0,-1),[661.1,-2778.32]];
  const front=[[683.6,-2782.35],...pier.slice(1,-1),[809.94,-2840.96]];
  const far=[[827.47,-2842.2],...east.slice(1)];
  for(const line of [westFront,front,[a,...slip.slice(1,5),b],far]){
    k.railing(line,.105,1.1);
    for(let i=1;i<line.length;i++){
      k.face(k.stone,line[i-1],line[i],-.9,.997,0x999389);
    }
  }
  k.railing([a,b],.105,1.1);
  k.floor([...bank.slice(0,-1),b,a,[359,-2722],[334.5,-2711]],.105,sand);
  k.floor([bank[3],bank[4],[669,-2792],[643,-2789],[608,-2782],[580,-2777],[565,-2771],
    [546,-2768],[518,-2764],[475,-2755],[435,-2747],[421,-2748],b],.105,sand);
  k.floor([...pier.slice(0,4),[812.3,-2815],[794,-2813],[752,-2810],[732,-2801],[701,-2795],[674,-2791]],.103,tile);
  k.floor([[830,-2822],...east.slice(1),[1024,-2823],[969,-2821],[927,-2818],[861,-2817]],.103,tile);
  k.ribbon(platform.slice(-3),5.8,.112,sand);
  k.ribbon(curve(westWalk),4.2,.113,sand);
  k.ribbon(curve(haiping),4.6,.109,tile);
  k.ribbon(curve(garden,1.7),2.89,.095,tile);
  k.ribbon(curve(garden,1.7),2.53,.107,0xa8654f,k.solid);
  links.forEach((path,i)=>k.ribbon(fillet(path),i<2?3.4:4.25,.118+i*.002,i<2?sand:tile));
  for(const [a,b] of [[[427,-2730.84],[670,-2780.14]],[[844,-2801.52],[895,-2805.85]]]){
    const f=frame(a,b);
    for(let j=.7;j<f.lengthM;j+=11.85){
      k.beam(f(j,-.24),f(j,-11.5),.106,.14,.006,0xb3a58f);
      lamps.push([f(j,-1.25),6.3,.72]);
      k.box(f(j,-.49),.09,.17,.17,1.11,0x645c51);
      k.face(k.lights,f(j-.092,-.395),f(j+.092,-.395),1,.131,0xffd392);
    }
  }
}

// Thin precast stone ribs run over the top of the backrest, around the
// lumbar curve and under the seat. Dark recesses separate adjoining ribs.
function flutedSeat(k,start,end){
  const f=frame(start,end),l=f.lengthM;
  k.beam(f(0,-.06),f(l,-.06),.04,.75,.435,0x61605a);
  k.beam(f(0,-.37),f(l,-.37),.39,.28,.97,0x6d6c67);
  const profile=[[-.57,.05],[-.57,1.28],[-.52,1.4],[-.4,1.46],[-.24,1.41],[-.18,1.32],[-.17,.72],
    [-.12,.56],[-.035,.52],[.3,.52],[.411,.49],[.48,.36],[.43,.22],[.32,.05]];
  const n=Math.ceil(l/.157);
  for(let i=0;i<n;i++){
    const s=l*i/n,t=s+l/n-.023;
    for(let j=1;j<profile.length;j++){
      const [d,y]=profile[j-1],[e,h]=profile[j];
      k.solid.quad(pt(f(s,d),y),pt(f(t,d),y),pt(f(t,e),h),pt(f(s,e),h),linear(i%3===1?0xd5d1c5:0xe8e2d1));
    }
  }
  k.face(k.walls,f(0),f(l),-.15,1.52,tile);
}

function gardens(k,flowers,lawn){
  // Keep a walkable lawn under the trees, just below the individual paths.
  k.floor([[372,-2785],[381,-2807],[458,-2838],[466,-2823],[533,-2830],[607,-2821],
    [641,-2822],[650,-2790],[581,-2777],[564,-2771],[480,-2754],[434,-2747],[422,-2748],
    [411,-2776],[402,-2773],[391,-2770],[375,-2766]],.025,0x758953,lawn);
  k.floor([[864,-2848],[962,-2856],[959,-2826],[938,-2820],[864,-2817]],.021,0x738855,lawn);
  k.floor([[723,-2828],[753,-2835],[794,-2838],[797,-2811],[750,-2809]],.022,0x647a47,lawn);
  flutedSeat(k,[486,-2788],[493.4,-2787.64]);
  for(const [x,z] of [[471,-2785],[512,-2787],[550,-2790],[619,-2802],[870,-2833],[897,-2836],[931,-2821]])
    k.bench([x,z],[x+2.65,z-.27],.03);
  const {leaf,bloom,rand}=flowers;
  // Long warm and cool ribbons along the south-facing lawn.
  for(let j=0;j<3;j++){
    const path=Array.from({length:51},(_,i)=>{
      const t=i/50;
      return [465+67*t,-2767-8*t-4.1*Math.sin(t*5.8)+j*1.44];
    });
    const tint=[0xb43147,0xe9be33,0x753959][j];
    k.ribbon(path,1.65,.203,0x596a35,k.foliage);
    for(let i=1;i<path.length;i++){
      for(let n=0;n<4;n++){
        const [x,z]=mix(path[i-1],path[i],n/4);
        const p=[x,z+(rand()-.5)*1.03],h=.21+.09*rand();
        leaf(p,h,.52,.24,0x57722c,.54);
        bloom(p,h+.201,.19+rand()*.083,tint);
      }
    }
  }
  for(const side of [-1,1]){
    const path=joinedEdges(curve(plan.track.slice(0,6),.93),8.6);
    for(const e of path){
      const p=side===1?e.left:e.right;
      if([404,524,585,637].some(x=>Math.abs(p[0]-x)<6))continue;
      const h=.35+.18*rand();
      leaf(p,h*.73,.86,h,rand()<.5?0x57672d:0x3b612e);
      if(rand()<.37)bloom(p,h*1.67,.23,rand()<.45?0xf4ece2:0xd189ae);
    }
  }
}

export function zhiyangGreenway(k,night,grass){
  const floral=planting(474081073);
  const lawn=new Batch();
  gardens(k,floral,lawn);
  const lamps=[];
  quays(k,lamps);
  runningTrack(k,lamps);
  for(const p of plan.garden.slice(1,-1)){
    const q=[p[0],p[1]-1.96];
    lamps.push([q,6,.76]);
    k.box(q,.02,.16,.16,.73,0x3e4340);
    k.face(k.lights,[q[0]-.082,q[1]+.082],[q[0]+.082,q[1]+.082],.55,.142,0xffdfad);
  }
  marina(k);
  const model=k.finish(night,false);
  // Share the city's grass scan without taking ownership of its material.
  const turf=lawn.mesh(grass??model.group.getObjectByName('沿江花境').material);
  turf.name='置阳与国航中心草坪';turf.receiveShadow=true;turf.userData.walkSurface='grass';
  model.group.add(turf);
  const plants=floral.install(model),set=model.setNight;
  const shine=greenwayLights(model,lamps);
  model.setNight=value=>{set(value);plants(value);shine(value);};
  model.setNight(night);
  return model;
}
