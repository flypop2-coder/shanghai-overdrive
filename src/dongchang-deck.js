import * as T from 'three';
import {Batch,linear} from './city-geometry.js';
import {pt,len,mix} from './pujiang-detail.js';
import {deckLighting} from './dongchang-lighting.js';

// A path station is shared by the soffit, steel box edge, rubber surfacing,
// wooden handrail and walk barrier. Pass physical openings through to all.
export const mint=0xc5d6bf, concrete=0xb6b7ad, stone=0xb8b7ae, red=0xaa534d,
  black=0x393e46, stripe=0xe3e1d6, steel=0x999fa0, light=0xf9d3a1;
const box=0x969c9f,shadow=0x59636b;
export function samples(a,b,step,knots=[]){
  const cuts=[a,...knots.filter(v=>v>a+.002&&v<b-.002),b].sort((p,q)=>p-q);
  const out=[a];
  for(const t of cuts.slice(1)){
    const s=out.at(-1),n=Math.ceil((t-s)/step);
    for(let i=1;i<=n;i++)out.push(s+(t-s)*i/n);
  }
  return out;
}
export function join(rows,fn){
  for(let i=1;i<rows.length;i++)fn(rows[i-1],rows[i],(rows[i-1]+rows[i])*.5);
}
export function band(batch,a,b,c,d,y,Y,col){
  batch.quad(pt(a,y),pt(b,Y),pt(c,Y),pt(d,y),linear(col),
    [a,b,c,d].map(([x,z])=>[x/4.24,z/4.24]));
}
export function wall(batch,a,b,y,Y,low,high,col){
  batch.quad(pt(a,y+low),pt(b,Y+low),pt(b,Y+high),pt(a,y+high),linear(col));
}
export function trackPaint(batch,line,s,t,u,v,y,Y,col){
  band(batch,line(s,u),line(t,u),line(t,v),line(s,v),y,Y,col);
}

// Repeating, perforated glass fins in one batch. Mipmaps average the
// narrow gaps in the distance, avoiding thousands of individual meshes.
function bladeMaterial(){
  const w=64,h=8,data=new Uint8Array(4*w*h);
  for(let i=0;i<w*h;i++){
    const x=i%w;
    const fade=x<4?.72:x<7?.92:x<25?.78:x<36?.56:.96;
    const c=fade*(.87+.13*Math.floor(i/w)/7);
    data.set([242*c,255*c,234*c,x<38?255:0],4*i);
  }
  const map=new T.DataTexture(data,w,h,T.RGBAFormat);
  map.colorSpace=T.SRGBColorSpace;
  map.wrapS=T.RepeatWrapping;map.generateMipmaps=true;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.needsUpdate=true;
  return new T.MeshLambertMaterial({vertexColors:true,map,alphaTest:.46,side:T.DoubleSide});
}
function trackMaterial(){
  let seed=826472;
  const data=new Uint8Array(4*128*128);
  for(let i=0;i<128*128;i++){
    seed=seed*16807%2147483647;
    const c=seed%7===0?149:200+(seed%56);
    data.set([c,c,c,255],4*i);
  }
  const map=new T.DataTexture(data,128,128);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter;map.needsUpdate=true;
  return new T.MeshLambertMaterial({vertexColors:true,map,side:T.DoubleSide});
}
export function bridgeKit(k){
  const fins=new Batch(),top=new Batch(),sources=[];
  const fence=(a,b,y,Y,direction,thickness=.82,guard=true)=>{
    const L=len(a,b);
    if(L<.003)return;
    const dx=(b[0]-a[0])/L,dz=(b[1]-a[1])/L;
    const off=(p,d)=>[p[0]-dz*d*direction,p[1]+dx*d*direction];
    // A shallow nosing and recessed, folded lower edge lighten the
    // silhouette. The cap is shallow enough to see the river when seated.
    const A=off(a,.15),B=off(b,.15);
    // Close the girder along the exact shared vertices. Adjacent
    // bevels turn by different angles, especially at the light wells.
    wall(k.solid,a,b,y,Y,-thickness,.041,box);
    wall(k.solid,A,B,y,Y,-.47,.052,concrete);
    band(k.solid,A,B,off(b,-.12),off(a,-.12),y+.051,Y+.051,concrete);
    if(thickness>.47){
      k.solid.quad(pt(A,y-.47),pt(B,Y-.47),pt(off(b,-.53),Y-thickness),
        pt(off(a,-.53),y-thickness),linear(box));
      wall(k.solid,off(a,.16),off(b,.16),y,Y,-.408,-.38,shadow);
    }
    if(!guard)return;
    sources.push([a,b,y,Y]);
    wall(k.walls,a,b,y,Y,-.08,1.27,0xffffff);
    const n=Math.max(1,Math.round(L/.137));
    fins.quad(pt(a,y+.042),pt(b,Y+.042),pt(b,Y+1.271),pt(a,y+1.271),linear(mint),
      [[0,0],[n,0],[n,1],[0,1]]);
    const strip=(u,v,height,h,hex,batch)=>{
      const p=off(a,u),q=off(b,u),r=off(b,v),s=off(a,v);
      wall(batch,p,q,y,Y,height,height+h,hex);
      wall(batch,s,r,y,Y,height,height+h,hex);
      band(batch,p,q,r,s,y+height+h,Y+height+h,hex);
    };
    strip(-.15,.07,1.027,.071,0x8f5c46,k.solid);
    wall(k.lights,off(a,-.145),off(b,-.145),y,Y,.998,1.026,0xd7b47e);
    band(k.solid,off(a,-.084),off(b,-.084),off(b,.083),off(a,.083),y+1.27,Y+1.27,0xd6dfc9);
    if(L>1.2){
      for(let i=0;i<L;i+=2.48){
        const u=i/L,p=mix(a,b,u),v=y+(Y-y)*u;
        k.beam(off(p,-.055),off(p,.055),v,.069,1.265,0xa9b6a6);
      }
    }
  };
  function install(model){
    const blades=bladeMaterial(),rubber=trackMaterial();
    const rails=fins.mesh(blades),path=top.mesh(rubber);
    rails.name='东昌栈桥 · 浅绿竖片栏板';
    path.name='东昌栈桥 · 红色跑道、漫步道与双向骑行道';
    rails.receiveShadow=path.receiveShadow=true;
    path.userData.walkSurface='paving';
    path.userData.flightStructure=true;
    model.group.add(rails,path);
    const wash=deckLighting(model,path,rubber,sources);
    const change=model.setNight,release=model.release;
    model.setNight=night=>{
      change(night);
      wash(night);
      blades.emissive.setHex(night?0x55503c:0);
      rubber.emissive.setHex(night?0x201919:0);
    };
    model.release=()=>{
      for(const mat of [blades,rubber]){mat.map.dispose();mat.dispose();}
      release();
    };
  }
  return {fence,top,install};
}
