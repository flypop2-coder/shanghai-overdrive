import {lester as at,gardenAt} from './lester-site.js';
import {insideRing} from './acoustic-reflections.js';
import {circle,edges,frame,pt} from './pujiang-detail.js';
import {linear} from './city-geometry.js';
import survey from '../tools/surveys/lester-garden.json' with {type:'json'};

export const gardenTrails=survey.paths.map(at.path);
export const lesterTrees=[
  [-15.71,12.73,10.82,8.64],[15.83,12.414,10.19,7.757],
  [-5.61,26.67,9.42,6.114],[6.473,26.45,10.731,7.925],
  [-10.543,39.787,8.375,6.264],[10.849,32.79,7.713,4.86],
  [-23.38,32.48,8.73,5.68],[-24.164,39.125,5.841,4.2],[-16.47,43.69,6.43,4.32],
  [-12.453,48.711,5.368,4.352],[21.123,28.658,4.86,3.717],
  [27.76,39.1,6.79,4.42],[17.97,42.619,6.651,4.437],[11.361,50.263,5.9,4.36],
  [-23.21,-20.61,7.84,6.16],[-29.747,-16.988,9.11,6.7],[-36.312,-13.642,8.06,5.43],
  [-44.11,-10.209,9.816,6.54],[-50.746,-6.714,7.133,5.81],
  [-15.218,-24.31,8.913,6.05],[14.718,-24.413,8.157,5.942],
].map(([x,z,h,w])=>[...at(x,z),h,w]);

const pale=0xd4cfc2,ash=0x9b958b,iron=0x383934,teak=0x9d6242;
const shades=[0x729241,0x395e36,0x637338,0x43572c,0x826437,0x5d7333,0x869746];
const flowers=[0xcf4441,0x9265b5,0xf1d083,0xe598a5,0xd86d4b,0xde6942,0xc06697];
const plaza=.179;
function fringe({k,plants},ring,y,inside){
  const {rand,bloom,leaf}=plants;
  const X=ring.map(p=>p[0]),Y=ring.map(p=>p[1]);
  for(let d=Math.min(...Y)+.21;d<Math.max(...Y);d+=.723){
    for(let s=Math.min(...X)+.167;s<Math.max(...X);s+=.684){
      const u=s+rand()*.39,v=d+rand()*.32;
      if(!insideRing(ring,u,v))continue;
      const p=at(u,v),t=u*.72+v*.68;
      const n=Math.floor(Math.abs(12*Math.sin(.417*u-.247*v)+2.23*Math.sin(t)));
      const h=.213+.153*rand()+.053*Math.cos(t);
      const shade=shades[n%shades.length];
      leaf(p,y+h*.5,.384+.214*rand(),h,shade,.442);
      if(n%3!==0){
        const color=flowers[n%flowers.length];
        for(let l=0;l<(inside?6:3);l++){
          const a=rand()*Math.PI*2;
          bloom(at(u+.247*Math.sin(a),v+.24*Math.cos(a)),y+h*(1.27+rand()*.32),
            .055+.071*rand(),color);
        }
      }else{
        // Fine grass blades in small, irregular clumps between the wider leaves.
        const light=linear(n%2?0xbdab68:0xb1b766);
        for(let j=0;j<7;j++){
          const a=rand()*Math.PI*2,w=.18*rand(),x=u+w*Math.sin(a),z=v+w*Math.cos(a);
          k.foliage.tri(pt(at(x-.036,z-.029),y+.16),pt(at(x+.041,z+.04),y+.16),
            pt(at(x+.292*Math.sin(a),z+.292*Math.cos(a)),y+.466+rand()*.327),light);
        }
      }
    }
  }
}

function perimeter(ctx){
  const {k,walls,plants}=ctx;
  const turf=at.path(survey.turf);
  // A continuous lower surface supports the grass as well as every
  // rounded planter edge. Upper polygon boundaries meet along the trails.
  k.floor(at.path(survey.outline),.161,0x7a8261);
  for(const [outline,...holes]of survey.walk)
    k.floor(at.path(outline),.181,pale,k.deck,holes.map(at.path));
  k.floor(turf,.197,0x718f36,k.foliage);
  edges(turf,(a,b)=>{
    k.beam(a,b,.157,.116,.064,0xaaa799);
  });
  for(const shape of survey.beds){
    const ring=at.path(shape);
    k.floor(ring,.311,0x6e783a,k.foliage);
    edges(ring,(a,b)=>{
      k.face(k.solid,a,b,.134,.194,ash);
      k.beam(a,b,.304,.097,.041,pale);
    });
    fringe(ctx,shape,.311,false);
  }
  for(const ring of survey.shrubs)fringe(ctx,ring,.189,true);
  for(const [x,d] of [[10.79,33.66],[-10.28,40.7],[-5.64,27.876],[7.295,27.146],[-14.61,46.21],[19.17,37.6]]){
    for(let i=0;i<6;i++)plants.leaf(at(x,d),.536+i*.214,.583-i*.065,.435,
      i%2?0x385a21:0x406630);
    for(const a of [-.86,.79])plants.leaf(at(x+a,d-.14),.634,.41,.369,0x89a543);
  }
  // Segmented low, backless seats follow the ellipse. Their ends leave
  // both paths through the side planting and the wide mouth open.
  for(const sign of [-1,1]){
    const seatAt=(t,r)=>gardenAt(sign>0?t:Math.PI-t,r);
    for(const a of [-.573,-.318,-.067,.188,.441,.706,.957]){
      const b=a+.217;
      for(let i=0;i<4;i++){
        const l=a+(b-a)*i*.25,h=l+(b-a)*.25;
        for(let j=0;j<6;j++){
          const r=2.652+j*.095;
          k.beam(seatAt(l,r),seatAt(h,r),.582,.088,.07,teak);
        }
      }
      for(const t of [a+.023,b-.023])k.beam(seatAt(t,2.678),seatAt(t,3.122),.154,.152,.441,ash);
      walls.push({ring:[seatAt(a,2.628),seatAt(b,2.628),seatAt(b,3.17),seatAt(a,3.17)],base:.157,height:.676});
      if(a<.92)k.face(k.lights,seatAt(a+.024,2.781),seatAt(b-.024,2.781),.538,.024,0xffcb84);
    }
  }
}

function court({k,plants}){
  // The private forecourt has a lighter stone stripe through the old
  // service-road footprint. Preserve an uninterrupted drive across it.
  k.floor(at.path([[-56.32,13.96],[-50,-2],[-34,-2],[-12,8.07],[12,8.07],[32,-2],[54,2],
    [48.21,27.39],[41.41,32.978],[34.418,35.067],[10.88,20.524],[-8.722,21.523],
    [-32.621,34.014],[-40.866,29.24]]),.162,0xb6b3aa);
  k.floor(at.path([[-42.857,27.44],[-39.06,17.23],[-12.8,7.21],[12.937,7.21],
    [39.27,19.163],[40.663,28.146],[13.602,14.863],[-12.57,15.4]]),plaza,0xd6d0c4);
  k.floor(at.path([[-40.92,30.39],[-10.93,15.893],[12.99,14.619],[42.62,30.573],
    [40.19,33.473],[11.919,18.644],[-10.4,19.914],[-38.191,32.418]]),.167,0x9f9d97);
  for(const t of [-1,1]){
    const a=t*15.78,p=at(a,12.614);
    k.floor(circle(p,1.23,18),.186,0x5e652f,k.foliage);
    for(let j=0;j<10;j++){
      const phi=j*Math.PI*.2;
      plants.leaf(at(a+.78*Math.sin(phi),12.61+.78*Math.cos(phi)),.376,.488,.321,0x477331);
    }
    const axis=frame(at(t*13.69,8.94),at(t*40.21,21.48));
    for(let j=1;j<5;j++){
      const x=(j+.5)*5.86;
      const center=axis(x,t*1.19);
      const f=frame(center,axis(x+1,t*1.19));
      for(let i=-3;i<=3;i++)plants.leaf(f(.686*i),.468,.475,.287,0x47632d);
      k.beam(f(-2.486),f(2.486),.146,.994,.113,ash);
      k.beam(f(-2.452),f(2.452),.248,.92,.021,0x424c24);
    }
  }
  // Connect the outer walks to both adjacent pavements.
  k.floor(at.path([[-7.78,55.692],[8.571,55.692],[8.894,60.98],[5.441,64.32],
    [-3.621,63.265],[-8.324,59.186]]),.158,0xc8c4b9);
  for(const [i,line]of gardenTrails.entries()){
    const f=frame(...line.slice(-2));
    const length=i===1?.29:1.311;
    k.ribbon([f(f.lengthM-4.036),f(f.lengthM+length)],1.746,.169,pale);
  }
}
function gardenLighting({k}){
  for(const [s,v,h] of [[-15.24,45.72,4.79],[14.518,46.678,4.63],[-20.827,31.24,3.925],[22.438,28.744,3.959]]){
    const p=at(s,v);
    k.tube(p,p,.155,h,.048,iron);
    k.tube(p,p,.144,1.136,.082,iron);
    k.beam(at(s-.361,v),at(s+.361,v),h-.024,.194,.083,iron);
    for(const u of [-.256,.252]){
      const q=at(s+u,v);
      k.tube(q,q,h-.203,h,.106,iron);
      k.tube(q,q,h-.233,h-.196,.084,0xffe5a3,k.lights);
      k.floor(circle(q,.083,7),h-.233,0xffe5a3,k.lights);
    }
  }
}
export function lesterGarden(ctx){
  court(ctx);perimeter(ctx);gardenLighting(ctx);
}
