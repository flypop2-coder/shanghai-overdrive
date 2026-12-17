// Crossings west of the General Post Office. The narrow Shanxi timber
// bridge predates today's footbridge. The original Chekiang truss carried
// double tram track on a concrete deck after its 1924 conversion.
// https://www.meet-in-shanghai.net/cn/news/take-a-look-at-the-30-bridges-on-the-suzhou-creek-247316/
// https://news.online.sh.cn/news/gb/content/2015-10/18/content_7586166.htm
// https://bbs.co188.com/thread-10536022-1-1.html
// Widths of the timber walks, piles, colours, grades and pier details
// are estimates. All distances below are metres on the existing graph.
export const upstream={
 '造币厂桥':{width:6,walk:.947,length:60.67,middle:37.34,timber:5,rise:1.94},
 // Kiangse waterworks crossing, omitted by the surviving road graph.
 // https://hkda.shhk.gov.cn/hkda/gzdt/20260430/459fb933-6d74-4d34-b82a-54283d632965.html
 '江西路桥':{width:3.42,walk:.793,length:68,timber:7,middle:40.8,rise:1.814,lightOnly:true,pipe:true},
 '河南路桥':{width:12.8,walk:2.7,length:64.46,span:36.58,middle:48.066,rise:2.88},
 '山西路桥':{width:3.62,walk:.88,length:50.6,timber:6,middle:36.86,rise:1.819,lightOnly:true},
 '老闸桥':{width:6.59,walk:1.328,length:60.06,timber:7,middle:35.92,rise:2.06},
 '浙江路桥':{width:6.79,walk:3.555,length:59.74,middle:30.09,rise:1.054,truss:3.642},
 '西藏路桥':{width:12.78,walk:2.68,length:68.29,span:36.58,middle:42.396,rise:2.742,skew:.08}
};
const iron=0x485052,edge=0x727576,under=0x373e40,wood=0x725039,dark=0x403125,grain=0x917150;
const two=[-1,1],pi=Math.PI;
export const outer=(q,s)=>s*q.edge-(q.skew||0);
const half=5.419,depth=2.184;
function rise(t){return Math.sin(pi*t)*depth;}
export function trussHeight(q,d){
 if(!q.truss||d<q.start+.956||d>q.end-.956)return Infinity;
 const t=(d-q.start-.956)/(q.length-1.912);
 return half+rise(t);
}
export function timberDeck(q,P,{road,mark,steel,light}){
 const timber=(a,b,r,col)=>steel(P(...a),P(...b),r,col);
 const k=q.edge-.111,step=(q.len-14)/q.timber;
 const plank=([d,D],u,v,col,y=0)=>road(P(d,u,y),P(d,v,y),P(D,v,y),P(D,u,y),col);
 const post=(d,x,h)=>timber([d,x,-.449],[d,x,h],.079,dark);
 const cross=d=>timber([d,-k,-.353],[d,k,-.353],.12,wood);
 for(let i=0;i<q.timber;i++){
  const a=7+i*step,b=a+step;
  const n=Math.ceil(step/.319);
  for(let j=0;j<n;j++){
   const d=a+j*step/n,D=d+step/n;
   plank([d,D],-q.edge,q.edge,[0x876949,0x836447,0x785b41,0x80644e,0x8a6c50][(j+2*i)%5]);
   mark(P(d,-k,.006),P(d,k,.006),P(d+.013,k,.006),P(d+.013,-k,.006),dark);
  }
  for(const s of two){
   const x=s*k;
   for(const l of [.18,.56,1.049])timber([a,x,l],[b,x,l],l>1?.06:.038,wood);
   for(let j=0;j<4;j++){
    const d=a+step*j/4,D=d+step/4;
    post(d,x,1.164);
    if(j%2===0)for(const y of [.21,.969])timber([d,x,y],[D,x,1.179-y],.027,grain);
   }
   for(const m of [.25,.75,1])timber([a,x*m,-.161],[b,x*m,-.161],.119,dark);
  }
  if(q.pipe){
   timber([a,k+.334,-.372],[b,k+.334,-.372],.249,iron);
   for(const t of [a,a+step/2]){
    timber([t,k+.334,-.361],[t+.149,k+.334,-.361],.289,under);
    timber([t,k-.317,-.67],[t,k+.671,-.67],.073,edge);
   }
  }
  cross(a);
  if(!i)continue;
  for(const j of [-1,-.5,0,.5,1]){
   timber([a,j*k,-3.912],[a,j*k,-.231],.143,dark);
   for(const s of two)timber([a,j*k,-1.571],[a+s*1.293,j*k,-.313],.084,wood);
  }
  for(const s of two){
   timber([a,s*k,-2.378],[a,0,-.388],.063,wood);
   timber([a,s*(k+.257),-3.74],[a,s*(k+.257),.34],.125,wood);
  }
 }
 cross(q.len-7);
 for(const s of two){
  const x=s*k;
  post(q.len-7,x,1.137);
  for(const d of [7,q.len-7]){
   timber([d,x,0],[d,x,3.058],.085,dark);
   timber([d,x,3.055],[d,x,3.148],.222,iron);
   light(P(d,x,3.132),P(d,x,3.694),.172);
   timber([d,x,3.692],[d,x,3.792],.222,iron);
   timber([d,x,3.79],[d,x,4.04],.074,iron);
  }
 }
 for(const [d,D]of [[0,7],[q.len-7,q.len]]){
  plank([d,D],-q.edge,q.edge,0x766958);
  const a=d?d:D;
  road(P(a,-k,0),P(a,k,0),P(a,k,-3.3),P(a,-k,-3.3),0x907c66);
 }
}
export function chekiangDeck(q,P,{road,mark,steel,wire,light}){
 const rail=(a,b,r,col=iron)=>steel(P(...a),P(...b),r,col);
 const n=12,X=q.truss,start=q.start+.956,end=q.end-.956;
 const D=i=>start+(end-start)*i/n,top=i=>half+rise(i/n),base=i=>half*(1-Math.sin(pi*i/n))-.255*Math.sin(pi*i/n);
 // Short level approaches meet the street rails on either bank.
 for(let i=0;i<60;i++){
  const a=q.len*i/60,b=q.len*(i+1)/60;
  const slab=(u,v,y,col,fn=road)=>fn(P(a,u,y),P(a,v,y),P(b,v,y),P(b,u,y),col);
  slab(-q.edge,q.edge,0,0x696357);
  for(const s of two){
   slab(3.54*s,s*q.edge,.012,0xa59880);
   slab(5.48*s,5.57*s,.022,0xccbea6,mark);
   for(const j of two){
    const k=s*1.63+j*.7175;
    slab(k-.067,k+.067,.013,under,mark);slab(k-.029,k+.029,.022,0xbdbab1,mark);
   }
   wire(P(a,s*1.63,5.15),P(b,s*1.63,5.15));
   if(!(i%3)){
    rail([a,s*(q.edge-.14),0],[a,s*(q.edge-.14),1.16],.052);
    for(const y of [.19,1.08])rail([a,s*(q.edge-.14),y],[a+q.len/20,s*(q.edge-.14),y],.043);
    for(const y of [.215,1.051])rail([a,s*(q.edge-.14),y],[a+q.len/20,s*(q.edge-.14),1.266-y],.025);
   }
   if(!(i%5))rail([a,s*q.edge,-.042],[a,s*X,-.66],.072);
   rail([a,s*q.edge,-.122],[b,s*q.edge,-.122],.124,iron);
  }
 }
 // Paired lenticular lattice trusses with cross frames, connections and
 // gussets. Main shores sit inside the cantilevered slow lanes and walks.
 for(const s of two){
  const x=s*X;
  for(let i=0;i<=n;i++){
   const a=D(i),y=top(i),z=base(i);
   rail([a,x,-.51],[a,x,y],i===0||i===n?.2:.116);
   for(const t of two)rail([a-.126*t,x+s*.153,-.259],[a-.126*t,x+s*.153,y],.031,edge);
   for(const h of [y,z,.032])rail([a-.267,x,h],[a+.267,x,h],.166,edge);
   if(i===n)continue;
   const b=D(i+1),Y=top(i+1),Z=base(i+1);
   rail([a,x,y],[b,x,Y],.149);rail([a,x,z],[b,x,Z],.14);rail([a,x,-.277],[b,x,-.277],.243);
   rail([a,x,1.071],[b,x,1.071],.042);
   if(i<8)rail([a,x,z],[b,x,Y],.095);
   if(i>=4)rail([a,x,y],[b,x,Z],.095);
   for(let j=0;j<9;j++){
    const t=(j+.5)/9,k=a+(b-a)*t,h=y+(Y-y)*t;
    rail([k,x+s*.148,h],[k,x+s*.189,h],.029,under);
    if(!(j%2))rail([k,x,.037],[k,x,1.064],.028);
   }
  }
  for(const a of [start,end]){
   rail([a,x-.302,-.785],[a,x+.302,-.785],.323,under);
   rail([a,x,half-.126],[a,x-s*1.248,half-.126],.123);
   light(P(a,x-s*.421,4.934),P(a,x-s*.421,5.19),.122);
  }
 }
 for(let i=0;i<=n;i++){
  const d=D(i),y=top(i);
  rail([d,-X,y],[d,X,y],.102);
  rail([d,-X,-.369],[d,X,-.369],.169,under);
  if(i===n)break;
  for(const s of two)rail([d,X*s,y],[D(i+1),-X*s,top(i+1)],.059);
 }
}
