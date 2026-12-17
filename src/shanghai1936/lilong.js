// Residential compounds. Layered upturned gate roofs and the 4 rows /
// 79 units are based on the municipal conservation listing.
// https://www.meet-in-shanghai.net/cn/shanghai-cultural-relics-protection-unit/bugaori-039569/
// https://www.xufang.cn/product/38.html (Jianye developed in phases through 1938).
// Individual house spacing and extent of the 1936 phase are inferred.
export const sizes={bourgogne:[66,105,10.9],jianye:[100,90,10.9]};
const stone=0xc4b5a0,wall=0xe7deca,slate=0x484744,tile=0x934531,brick=0x814633;
function gate(h,x,z,yaw,simple){
 const side=Math.sin(yaw),front=Math.cos(yaw);
 const p=(a,y,d)=>[x+front*a+side*d,y,z-side*a+front*d];
 const box=(a,y,d,w,H,D,c)=>h.box(...p(a,y,d),w,H,D,c,'paint',yaw);
 const slab=(a,b,c,d,k)=>h.quad(p(...a),p(...b),p(...c),p(...d),k);
 for(const k of (simple?[0]:[-1,0,1])){
  const a=k*3.94,r=k?1.03:2.12,t=k?2:2.35,H=k?4.67:7.02;
  for(const s of [-1,1]){
   const j=a+s*(r+.36);
   box(j,t/2,0,.72,t,.88,slate);
   box(j,.32,0,.96,.63,1.04,stone);
   box(j,t,0,.91,.22,.98,stone);
   box(j,(t+H)/2,0,.72,H-t,.79,k?wall:stone);
  }
  for(let i=0;i<20;i++){
   const arc=(j,R,d)=>[a+Math.cos(j*Math.PI/20)*R,t+Math.sin(j*Math.PI/20)*R,d];
   const b=arc(i,r,.39),c=arc(i+1,r,.39);
   slab(b,c,[c[0],H,.39],[b[0],H,.39],wall);
   slab([b[0],b[1],-.39],[c[0],c[1],-.39],[c[0],H,-.39],[b[0],H,-.39],wall);
   slab(c,b,arc(i,r,-.39),arc(i+1,r,-.39),stone);
   slab(arc(i,r,.415),arc(i+1,r,.415),arc(i+1,r+.22,.415),arc(i,r+.22,.415),slate);
  }
  const width=(r+.97)*2;
  box(a,H-.12,0,width,.22,1.56,wall);box(a,H+.12,0,width-.18,.23,1.42,slate);
  for(let i=-3;i<=3;i++){
   box(a+i*(width-.88)/6,H-.42,0,.18,.39,1.35,stone);
   box(a+i*(width-.88)/6,H-.29,0,.41,.14,1.4,slate);
  }
  for(const s of [-1,1])for(let j=0;j<12;j++){
   const corner=(i,d)=>[a+(i/12-.5)*(width-.74+d),H+.91-.81*d+Math.pow((i-6)/6,6)*.49*d,d*s*1.48];
   slab(corner(j,0),corner(j+1,0),corner(j+1,1),corner(j,1),tile);
   h.rod(p(...corner(j,1)),p(...corner(j+1,1)),.071,0x723c29,'paint',6);
  }
  box(a,H+.98,0,width-.48,.19,.28,tile);
 }
 if(!simple){
  h.sign(...p(0,5.89,.452),3.17,.82,'里 高 步',0x26251e,null,yaw);
  h.sign(...p(0,5.09,.452),3.8,.44,'CITÉ BOURGOGNE',0x26251e,null,yaw);
 }else h.sign(...p(0,5.51,.452),3.2,.84,'里 高 步',0x26251e,null,yaw);
}
function residences(h,night,X,Z,angle,n,d){
 const c=Math.cos(angle),s=Math.sin(angle),p=(x,y,z)=>[X+x*c+z*s,y,Z+z*c-x*s];
 const box=(x,y,z,w,H,D,k,m)=>h.box(...p(x,y,z),w,H,D,k,m,angle);
 const L=n*d/2;
 box(0,3.45,0,L*2,6.9,9.7,brick,'brick');
 for(const k of [-1,1]){
  const z=k*4.85;
  box(0,6.91,z,L*2,.19,.68,stone);
  box(0,3.68,z,L*2,.15,.24,stone);
  h.quad(p(-L,6.92,z*1.08),p(L,6.92,z*1.08),p(L,8.75,0),p(-L,8.75,0),tile);
  h.quad(p(k*L,6.89,-4.85),p(k*L,6.89,4.85),p(k*L,8.75,0),p(k*L,8.75,0),brick,'brick');
  box(k*L,3.52,0,.24,7.05,10.24,0x967766,'brick');
  for(const y of [.48,3.63,6.86])box(k*L,y,0,.34,.19,10.35,stone);
  for(let j of [-1,1])for(let y of [2,5.4]){
   h.window(...p(k*(L+.185),y,2.25*j),1.4,1.99,'wood',angle+k*Math.PI/2,night&&j>0);
   for(let sign of [-1,1])box(k*(L+.115),y+sign*1.06,2.25*j,.37,.16,1.71,stone);
  }
 }
 for(let i=0;i<n;i++){
  const x=(i+.5)*d-L;
  const warm=night&&(i+Math.round(X))%3!==0;
  for(const k of [-1,1]){
   h.window(...p(x,5.25,k*4.91),2.26,2.1,'wood',angle+(k<0?Math.PI:0),warm);
   box(x,4.11,k*4.96,2.5,.17,.36,stone);
   h.window(...p(x,1.6,k*4.92),1.71,2.97,'door',angle+(k<0?Math.PI:0),false);
  }
  box(x,3.15,5.26,2.42,.24,1.04,slate);
  for(const k of [-1,1])box(x+k*.99,1.51,5.09,.24,3.02,.47,stone);
  box(x-d*.5,1.5,6,.23,3,2.55,brick,'brick');
  box(x-d*.5,3.07,6,.34,.17,2.61,slate);
  for(const k of [-1,1]){
   box(x,.23,5.28*k,1.97,.35,.79,0x63594d);
   box(x,.11,5.81*k,2.2,.2,.41,0x76695c);
  }
  if(i%2===0){
   box(x-d*.41,3.44,-5,.09,6.89,.1,0x504537,'metal');
   box(x+.94,2.86,-5.05,.2,.35,.24,night?0xf6c280:stone,night?'glow':'paint');
  }
  if(i%2===1)box(x,9.01,-1.03,.64,2.07,.76,brick,'brick');
 }
 box(0,8.8,0,L*2,.21,.24,slate);
}
function pavement(h,w,d){
 h.box(0,.011,0,w,.068,d,0x655e54);
 for(let k of [-1,1]){
  h.box(2.23*k,.051,0,.59,.012,d,0x857f72);
  h.box(1.86*k,.052,0,.105,.012,d,0x39362e);
  for(let j=-Math.floor(d/6);j<=d/6;j++){
   h.box(2.23*k,.062,3*j,.59,.015,.024,0x423e35);
   if(j%3===0)h.box(1.86*k,.059,3*j,.34,.016,.52,slate);
  }
 }
 for(let j=-Math.floor(d/5);j<=d/5;j++)h.box(0,.048,j*2.5,3.63,.011,.016,slate);
}
export const designs={
 bourgogne(h,n){
  pavement(h,65.9,104.94);
  for(let [i,x] of [-26.6,-10.5,8.7,24.9].entries()){
   residences(h,n,x,-26.2,Math.PI/2,10,4.74);
   residences(h,n,x,26.2,Math.PI/2,i===3?9:10,4.74);
  }
  for(const k of [-1,1]){
   h.box(k*19.6,1,51.7,26.63,2.04,.48,brick,'brick');
   h.box(k*19.6,2.113,51.7,26.66,.17,.78,slate);
  }
  gate(h,0,51.08,0,false);
  // Side entrance at the southern end of the cross passage.
  gate(h,31.55,0,Math.PI/2,true);
 },
 jianye(h,n){
  pavement(h,99.86,89.87);
  for(const x of [-26,26])for(let j=0;j<5;j++)residences(h,n,x,j*16.7-34,0,9,5.01);
  for(let k of [-1,1]){
   h.box(k*26.3,1,44,46.8,2.05,.39,brick,'brick');
   h.box(k*26.3,2.06,44,46.8,.19,.68,slate);
   h.box(k*3.12,2.34,44,.83,4.8,1.2,brick,'brick');
   h.box(k*3.12,4.78,44,1.11,.28,1.47,stone);
  }
  h.box(0,4.05,44,5.71,1.11,.79,brick,'brick');
  h.box(0,4.68,44,5.74,.21,1.1,slate);
  h.sign(0,4.05,44.44,3.76,.83,'里 業 建',0x30302b,wall);
 }
};
