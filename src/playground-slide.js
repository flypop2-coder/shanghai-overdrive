import {linear} from './city-geometry.js';
import {pt,circle} from './pujiang-detail.js';
import {play as f,gardenLevel as base,loungeLevel as top,slideStart,slideEnd} from './playground-site.js';
import {cafeSet} from './playground-terrace.js';

const ink=0x334247,lemon=0xffcf48,azure=0x209cca;
const radius=2.827,d=90.253,x=-23.436;
function track(){
  const path=[[slideStart,top+.814,0],[f(x,85.568),top+.794,0],[f(x,86.957),top+.669,0]];
  for(let i=0;i<=44;i++){
    const t=i*Math.PI/22;
    path.push([f(x+radius*(1-Math.cos(t)),d+radius*Math.sin(t)),top+.357-i*.073,t]);
  }
  path.push([f(x,d+1.074),base+1.313,0],[f(x,d+2.174),base+1.125,0],
    [f(x+.206,d+3.328),base+.99,.235],[f(x+.576,d+4.535),base+.913,.343],
    [f(x+1.025,d+5.69),base+.857,.254],[f(x+1.166,d+6.754),base+.84,.105],[slideEnd,base+.823,0]);
  return path;
}
function tube(ctx){
  const {k,wall,guard}=ctx;
  const sections=track().map(([p,h,a])=>{
    const [u,v]=f.local(...p);
    const across=s=>f(u+s*Math.cos(a),v-s*Math.sin(a));
    const point=(i,r=.645)=>{
      const b=i*Math.PI/8;
      return pt(across(r*Math.sin(b)),h-r*Math.cos(b));
    };
    return {across,p,h,point};
  });
  for(let i=0;i<sections.length;i++){
    const {point:a,across,p,h}=sections[i];
    const open=i>=sections.length-3;
    const band=i<=2||i%4===2||i===sections.length-1;
    for(let j=-8;j<8;j++){
      const above=j>=4||j< -4;
      if(above&&open)continue;
      if(band){
        const from=a(j,.665),to=a(j+1,.665);
        k.tube([from[0],from[2]],[to[0],to[2]],from[1],to[1],.027,ink,k.solid,4);
      }
      if(i===0)continue;
      const b=sections[i-1].point;
      const col=above?0x89d8fa:j===-4||j===3?0xf7ba40:j===-3||j===2?0x8ecbce:0x3292c9;
      (above?guard:k.solid).quad(b(j),b(j+1),a(j+1),a(j),linear(col));
    }
    if(i>1&&h<base+2.666){
      const prev=sections[i-1];
      for(const t of [-.538,0,.538])wall(across(t),prev.across(t),base-.042,h+.65-base);
      if(open)wall(across(-.52),across(.52),base-.034,.803);
    }
    if(i>1&&(i%8===3||i===sections.length-2)){
      k.tube(p,p,base,h-.493,.068,ink,k.solid,6);
      for(const s of [-1,1]){
        k.tube(p,across(.491*s),h-.704,h-.416,.044,ink);
      }
      wall(across(-.056),across(.056),base-.036,h-.429-base);
    }
  }
  const end=sections[0].across;
  k.beam(end(-.147),end(.147),top,.21,.741,ink);
  k.beam(end(-.642),end(.642),top+.182,.194,.827,azure);
  k.beam(end(-.68),end(.68),top+1.115,.206,.09,lemon);
}
// The slide is visible from both terraces. Its run-out, supports and
// raised entry have solid boundaries. It is not a player transport.
export function riverSlide(ctx){
  const {k}=ctx;
  const tiles=f.path([[-26.99,83.763],[-16.261,82.496],[-16.328,115.885],[-20.015,115.539],
    [-23.611,112.819],[-25.686,108.314],[-26.21,103.104],[-27.463,93.337]]);
  k.floor(tiles,base+.004,0xd2dbd7,k.solid);
  // Fill curved ribbons between successive lines. All strips stay
  // within the play apron in front of the glazed hall.
  const waves=[[84.945,.272,lemon],[89.875,1.476,azure],[93.647,-.443,0xf5c16c],
    [97.358,.83,lemon],[101.148,-1.122,azure],[104.361,1.033,0x9a74b7],[108.96,-.714,0xffcc58]];
  for(let i=1;i<waves.length;i++){
    const point=(t,j)=>f(-25.533+t*9.008,waves[j][0]+waves[j][1]*Math.sin(5.61*t));
    const outline=Array.from({length:21},(_,j)=>point(j/20,i)).
      concat(Array.from({length:21},(_,j)=>point(1-j/20,i-1)));
    k.floor(outline,base+.018,waves[i][2],k.solid);
  }
  for(const [u,v,r,c]of [[-23.43,103.283,.698,azure],[-19.443,100.402,.816,0xf3b35c],[-20.819,110.932,.577,0x81b6dc]])
    k.floor(circle(f(u,v),r,24),base+.028,c,k.solid);
  tube(ctx);
  cafeSet(ctx,-19.833,113.125,base+.027,4,false,.192);
}
