import {linear} from './city-geometry.js';
import {mix,len,pt,circle,frame,edges} from './pujiang-detail.js';

export const steel=0xb7bcba,white=0xedece6,cream=0xd9cdbc,gold=0xd29946,nightLight=0xffda91,
  silver=0xc7ccca,slate=0x38434a,ink=0x172631,blue=0x426377,cyan=0x548393,stone=0xc9c4bc;
export function loop(k,ring,y,w,h,col){
  edges(ring,(a,b)=>k.beam(a,b,y,w,h,col));
}
export function facet(batch,a,b,c,d,tint){
  batch.quad(a,b,c,d,linear(tint),[[0,0],[1,0],[1,1],[0,1]]);
}
export function glass(r,a,b,y,Y,count,rows,c,u=0,v=0){
  r.office.quad(pt(a,y),pt(b,y),pt(b,Y),pt(a,Y),linear(c),[[u,v],[u+count,v],[u+count,v+rows],[u,v+rows]]);
}
export function curtain(k,r,ring,y,h,rows,tint,pitch=2.28){
  let n=0;
  edges(ring,(a,b,i)=>{
    const N=Math.max(1,Math.round(len(a,b)/pitch));
    glass(r,a,b,y,h,N,rows,tint,n,0);
    n+=N;
    if(len(a,b)>.3)k.beam(a,b,h-.16,.24,.33,steel);
    k.box(a,y,.23,.23,h-y,steel);
  });
  k.floor(ring,h,0x858b88,k.solid);
}
export function sliding(k,r,f,w,top=4.13){
  k.face(r.wood,f(-w/2,-.42),f(w/2,-.42),.16,top,0x544438);
  const bays=Math.round(w/1.49);
  for(let j=0;j<bays;j++){
    const a=w*(j/bays-.5),b=a+w/bays;
    k.face(k.glass,f(a,-.3),f(b,-.3),.23,top-.17,j%3===0?0x779094:0x9b9184);
    for(let h of [.21,2.86])k.beam(f(a,-.13),f(b,-.13),h,.14,.1,steel);
    k.tube(f(a+.055,-.035),f(a+.055,-.035),.21,top,.049,white);
    if(j%2===1){
      for(const s of [a-.14,a+.14]){
        k.tube(f(s,.101),f(s,.101),.94,2.07,.031,0xd8be88);
        for(const h of [1.03,1.98])k.tube(f(s,-.13),f(s,.101),h,h,.024,0xd8be88);
      }
    }
  }
  r.screen(f(-w/2,-.08),f(w/2,-.08),.16,top,bays);
}
export function lawn(k,ring,y=.209){
  k.floor(ring,y,0x658249,k.solid);
  loop(k,ring,y-.12,.17,.142,0xb1ab9c);
}
export function drive(k,points,w,y=.178){
  k.ribbon(points,w+.38,y-.012,0xcabfae);
  k.ribbon(points,w,y,0x797b78);
}
export function bollards(k,a,b,n){
  for(let j=0;j<n;j++){
    const p=mix(a,b,j/(n-1));
    k.tube(p,p,.08,.91,.097,0x616e70);
    k.tube(p,p,.79,.843,.105,white);
    k.tube(p,p,.87,.927,.098,silver);
  }
}
export function grid(k,f,left,right,near,far,step,col,y=.162,w=.078){
  for(let x=left;x<=right+.001;x+=step)k.beam(f(x,near),f(x,far),y,w,.008,col);
  for(let v=near;v<=far+.001;v+=step)k.beam(f(left,v),f(right,v),y,w,.008,col);
}
export function cornerSign(k,center,toward,id,english){
  const f=frame(center,toward);
  k.beam(f(-1.55),f(1.55),.18,.23,1.09,slate);
  for(let side of [-1,1]){
    const p=x=>f(x*side,side*.132);
    k.sign(p(-1.3),p(1.3),.66,.352,id);
    k.sign(p(-1.23),p(1.23),.376,.21,english);
  }
}
export function dais(k,plants,p,r,y){
  const rim=circle(p,r,24);
  k.block(rim,.15,y-.15,0x817971);
  k.floor(circle(p,r-.11,24),y+.01,0x638354,k.solid);
  const n=Math.ceil(3*r);
  for(const a of circle(p,r*.61,n))plants.leaf(a,y+.33,r*.43,.57,0x557137);
  for(const a of circle(p,r*.87,4*n))plants.bloom(a,y+.48,.109,0xe55055);
}

