import * as T from 'three';
import {hall} from './hall.js';

export const sides=[-1,1], brass=0xc59450, black=0x211a16, ivory=0xffebbe, walnut=0x5d3021, milk=0xffe0a4;
// Build moving parts separately so the surrounding furniture stays instanced.
export function moving(h,x,y,z,make,update){
 const piece=hall();
 make(piece);piece.finish();piece.root.position.set(x,y,z);h.root.add(piece.root);
 h.animate((t,dt,state)=>update(piece.root,t,dt,state));
 return piece.root;
}
export function stop(h,id,short,x,z,label,detail,look,options={}){
 h.actions.push({id,short,x,z,radius:1.3,label,detail,look,...options});
}
export function pot(h,x,y,z,r,c=0x496043){
 h.cyl(x,y+r*.61,z,.72*r,1.2*r,0x984f38,'paint',14,r);
 h.cyl(x,y+1.22*r,z,r*1.04,.18*r,0xaf6242);
 h.cyl(x,y+1.32*r,z,.91*r,.02,0x30211c);
 for(let j=0;j<27;j++){
  const a=j*2.4,b=[x,y+1.3*r,z],d=.26+j*.037;
  const p=[x+Math.cos(a)*r*d,y+r*(4.9-j*.096),z+Math.sin(a)*r*d];
  const tip=[p[0]+Math.cos(a)*r*.63,p[1]+r*(.5-d),p[2]+Math.sin(a)*r*.63];
  const k=j%2?c:0x354c2e;
  h.rod(b,p,r*.034,k,'paint',5,r*.141);
  h.rod(p,tip,r*.151,k,'paint',5,.003);
 }
}
export function clock(h,x,y,z,r){
 h.rod([x,y,z-.12],[x,y,z],r,walnut,'wood',36);
 h.rod([x,y,z],[x,y,z+.029],r*.929,brass,'metal',36);
 h.rod([x,y,z+.03],[x,y,z+.045],r*.866,ivory,'paint',36);
 const pt=(a,m)=>[x+Math.sin(a)*m*r,y+Math.cos(a)*m*r,z+.063];
 for(let j=0;j<60;j++)h.rod(pt(j*Math.PI/30,.79),pt(j*Math.PI/30,j%5?.74:.63),r*(j%5?.008:.027),black,'paint',5);
 for(const [a,n]of [[-1.17,.49],[1.07,.66]])h.rod(pt(0,0),pt(a,n),.033*r,black);
 moving(h,x,y,z+.08,k=>k.rod([0,-r*.17,0],[0,r*.69,0],r*.012,0xa63026), (o,t)=>o.rotation.z=-Math.floor(t)*Math.PI/30);
}
export function desk(h,x,z,w,d,top=.84,c=walnut){
 h.solid(x,z,w,d);
 h.box(x,top-.047,z,w,.094,d,c,'wood');
 h.box(x,top-.15,z,w-.086,.14,d-.088,c,'wood');
 for(const i of sides)for(const j of sides){
  const u=x+(w/2-.096)*i,v=z+(d/2-.096)*j;
  h.box(u,top*.45,v,.107,top*.9,.107,c,'wood');
  h.box(u,.066,v,.118,.09,.118,brass,'metal');
 }
}
export function bulb(h,x,y,z,len,s=1){
 h.rod([x,y,z],[x,y+len,z],.02,black);
 h.cyl(x,y+.07,z,.144*s,.18,brass,'metal');
 h.ball(x,y-.113*s,z,.22*s,.236*s,.22*s,milk,'glow',16);
}
// Profiles turned on a vertical axis, with a dark recessed mouth.
export function turned(h,x,y,z,r,H,profile,c,kind='paint'){
 const pts=profile.map(([a,b])=>new T.Vector2(a*r,b*H));
 const mat=new T.MeshStandardMaterial({color:c,roughness:kind==='metal'?.26:.32,metalness:kind==='metal'?.62:.07,side:T.DoubleSide});
 const m=new T.Mesh(new T.LatheGeometry(pts,32),mat);
 m.position.set(x,y,z);h.root.add(m);
 h.cyl(x,y+H-.015,z,profile.at(-1)[0]*r*.934,.01,black);
 return m;
}
export function teapot(h,x,y,z){
 const c=0xeeddbd,blue=0x264973;
 h.ball(x,y+.118,z,.135,.109,.132,c,'paint',16);
 h.cyl(x,y+.205,z,.083,.016,blue);
 h.ball(x,y+.228,z,.028,.027,.028,blue);
 h.rod([x-.09,y+.094,z],[x-.207,y+.213,z],.043,c,'paint',10,.018);
 for(let i=0;i<10;i++){
  const p=j=>[x+.122+.072*Math.sin(Math.PI*j/10),y+.116+.066*Math.cos(Math.PI*j/10),z];
  h.rod(p(i),p(i+1),.013,blue);
 }
 for(const s of sides){
  const v=x+s*.254;
  h.cyl(v,y+.013,z+.13,.088,.015,blue);
  h.cyl(v,y+.051,z+.13,.039,.068,c,'paint',14,.063);
  h.cyl(v,y+.086,z+.13,.052,.004,0x9d511c);
 }
}
export function casement(h,x,y,z,w,height,night,side=0){
 const c=night?0x2c424c:0xe3eef0;
 const piece=(a,b,d,u,v,f,k,m)=>h.box(x+(side?d*side:a),y+b,z+(side?a:d),side?f:u,v,side?u:f,k,m);
 piece(0,0,0,w,height,.08,c,'glow');
 for(let j=-2;j<=2;j++){
  piece(j*w/4,0,.066,Math.abs(j)===2?.108:.044,height,.105,walnut,'wood');
  piece(0,height*j/4,.062,w,Math.abs(j)===2?.12:.047,.107,walnut,'wood');
 }
 piece(0,-height/2,.12,w+.23,.135,.42,0xbba787);
}
export function counterLamp(h,x,y,z){
 h.cyl(x,y+.026,z,.113,.048,brass,'metal');
 h.cyl(x,y+.221,z,.02,.41,brass,'metal');
 h.box(x,y+.401,z,.45,.15,.25,0x225e44,'mirror');
 h.box(x,y+.326,z,.39,.035,.221,milk,'glow');
}
