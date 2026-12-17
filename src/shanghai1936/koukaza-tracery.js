// Stained-glass cells and recessed fanlight. Rotate the entire drawing
// about its normal so it can be used on the transepts as well as the nave.
const pi=Math.PI,iron=0x29292a,stone=0xe1d0ad;
export function rose(h,x,y,z,r,lit,yaw=0){
 const point=(a,d,v)=>[x+r*d*Math.sin(a)*Math.cos(yaw)+v*Math.sin(yaw),y+r*d*Math.cos(a),z-r*d*Math.sin(a)*Math.sin(yaw)+v*Math.cos(yaw)];
 const fill=[0xa25745,0x527595,0xdaaa65,0x69866c,0x426588,0xcf8852];
 const colors=lit?fill:[0x533937,0x274b62,0x907550,0x456055,0x2d4253,0x885d42];
 const cells=[0,.221,.671,.831,.939];
 for(let j=0;j<32;j++){
  const start=j*pi/16,end=start+pi/16;
  for(let i=0;i<4;i++){
   const a=cells[i],b=cells[i+1];
   h.quad(point(start,a,0),point(start,b,0),point(end,b,0),point(end,a,0),colors[(i*3+(j+1)%4)%6],lit?'glow':'paint');
   h.rod(point(start,b,.034),point(end,b,.034),r*(i===3?.036:.016),i===3?stone:iron,'paint',5);
   if(!(j%2))h.rod(point(start,a,.013),point(start,b,.013),r*.012,iron,'paint',5);
  }
  h.rod(point(start,1.044,.013),point(end,1.044,.013),r*.051,stone,'paint',6);
  if(j%2){
   const p=k=>[point(start+k*pi/32,.45+.14*Math.cos(pi*k/2),.042),point(start+k*pi/32,.298,.042)];
   h.rod(p(-1)[0],p(0)[0],r*.016,stone,'paint',6);
   h.rod(p(0)[0],p(1)[0],r*.016,stone,'paint',6);
  }
 }
}
export function archivolt(h,x,z,r,H,c,lit,base=0){
 const a=i=>[x+r*Math.cos(pi*i/16),H+r*Math.sin(pi*i/16),z];
 const tint=lit?0xd09754:0x2d363b;
 h.box(x,(H+base)*.5,z-.061,r*2,H-base,.121,tint,lit?'glow':'paint');
 for(const s of [-1,1])h.box(x+s*r,(H+base)*.5,z,.12*r,H-base,.174,c);
 for(let i=0;i<16;i++){
  const p=a(i),q=a(i+1);
  h.quad(p,q,[x,H,z],[x,H,z],tint,lit?'glow':'paint');
  h.rod(p,q,r*.067,c,'paint',6);
  if(i%4===0)h.rod([x,H,z+.021],[p[0],p[1],z+.021],.035,iron);
 }
 h.box(x,H,z+.005,r*2,.114,.129,c);
}
