// The address graph connects the two quays, including both approaches.
// Only the central two spans are trussed. Streetcar rails continue through.
// https://www.shda.gov.cn/archives/gdxw/202601/t20260120_76430.html
// https://www.shhk.gov.cn/xwzx/002006/20190916/d01352cc-cf6f-4e80-a001-50367ee64319.html
// Abutments are fitted to the historical water mask. Panel heights,
// rivet spacing and the deck rise are visual estimates.
export const length=106.7, footway=3.6;
export const start=72, mid=start+length/2, end=start+length;
const panels=8, pitch=length/(2*panels),rise=1.66;
const chords=[6.76,7.35,7.8,8.05,8.13,8.05,7.8,7.35,6.76];
export function profile(e,d){
 if(d<36||d>=e.len)return {y:0,grade:0};
 if(d>=start&&d<=end)return {y:rise,grade:0};
 const span=d<start?36:e.len-end;
 const a=d<start?(d-36)/span:(e.len-d)/span;
 return {y:rise*a*a*(3-2*a),grade:(d<start?1:-1)*rise*6*a*(1-a)/span};
}
export function bridgeSurvey(e){
 if(!e)return ()=>null;
 return (x,z)=>{
  const u=x-e.x,v=z-e.z;
  const d=u*e.u+v*e.v,side=Math.abs(u*e.v-v*e.u);
  if(d<0||d>e.len||side>e.w/2+footway)return null;
  const {y,grade}=profile(e,d);
  const t=Math.max(0,(d-start)/pitch)%panels,i=Math.floor(t);
  const roof=d>=start&&d<=end?y+chords[i]+(chords[i+1]-chords[i])*(t-i):Infinity;
  return {d,side,y,grade,roof,sx:grade*e.u,sz:grade*e.v};
 };
}

export function drawBridge(e,{road,mark,steel,wire,light}){
 const half=e.w*.5,edge=half+footway;
 const pt=(d,k,h=0)=>[e.x+d*e.u+k*e.v,h+profile(e,d).y,e.z+d*e.v-k*e.u];
 const span=(from,to,r,c)=>steel(pt(...from),pt(...to),r,c);
 const grey=0x48534f,lit=0x717770,dark=0x313837;
 const nodes=[0,36,...Array.from({length:12},(_,i)=>39+i*3),
  ...Array.from({length:16},(_,i)=>start+pitch*(i+1)),
  ...Array.from({length:10},(_,i)=>end+(e.len-end)*(i+1)/10)];
 for(let i=1;i<nodes.length;i++){
  const a=nodes[i-1],b=nodes[i];
  const strip=(paint,k,w,y,c)=>paint(pt(a,k+w/2,y),pt(a,k-w/2,y),pt(b,k-w/2,y),pt(b,k+w/2,y),c);
  strip(road,0,e.w,0,0x585855);
  for(const s of [-1,1]){
   strip(road,s*(half+footway/2),footway,-.01,0x9a9285);
   strip(mark,s*(half+.127),.25,.048,0x77746b);
   for(const delta of [-.7175,.7175]){
    strip(mark,s*1.63+delta,.117,.013,dark);
    strip(mark,s*1.63+delta,.045,.019,0xc0b8ab);
   }
   wire(pt(a,s*1.63,5.65),pt(b,s*1.63,5.65));
   if(a<36)continue;
   span([a,s*edge,-.19],[b,s*edge,-.19],.214,grey);
   span([a,s*(edge-.1),1.08],[b,s*(edge-.1),1.08],.056,lit);
   span([a,s*(edge-.1),.29],[b,s*(edge-.1),.29],.05,grey);
   const steps=Math.ceil((b-a)/.33);
   for(let j=0;j<steps;j++){
    const d=a+j*(b-a)/steps;
    span([d,s*(edge-.1),.012],[d,s*(edge-.1),1.07],j===0?.066:.021,grey);
   }
  }
 }
 for(let section=0;section<2;section++){
  const root=start+section*length/2;
  for(let i=0;i<=panels;i++){
   const a=root+i*pitch,b=a+pitch,h=chords[i],k=chords[i+1],m=half+.28;
   if(i<panels||section===1){
    span([a,-m,h],[a,m,h],.202,grey);
    span([a,-m,h-.63],[a,m,h-.63],.071,lit);
    for(let j=0;j<16;j++)span([a,(j/8-1)*m,h-(j%2)*.63],[a,((j+1)/8-1)*m,h-((j+1)%2)*.63],.043,grey);
    span([a,-edge,-.36],[a,edge,-.36],.237,dark);
   }
   for(const side of [-1,1]){
    const x=side*m;
    if(i!==0||!section){
     for(const offset of [-.14,.14]){
      span([a+offset,x,.02],[a+offset,x,h],.084,grey);
      span([a+offset,x-side*.08,.15],[a+offset,x-side*.08,h],.032,lit);
     }
     for(let j=0;j<12;j++){
      const q=j/12;
      span([a+(j%2?-.147:.147),x,.17+q*(h-.41)],[a+(j%2?.147:-.147),x,.17+(q+1/12)*(h-.41)],.044,grey);
     }
     for(const y of [.31,h-.31]){
      span([a,x,y-.27],[a,x,y+.27],.259,grey);
      for(const u of [-1,1])for(const f of [-1,0,1])span([a+u*.168,x-side*.25,y+f*.18],[a+u*.168,x-side*.302,y+f*.18],.032,lit);
     }
     span([a,x,h-1.32],[a,side*(m-1.49),h-.63],.117,grey);
     if(i%4===0){
      span([a,x,4.93],[a,x+side*1.53,5.45],.074,grey);
      const t=x+side*1.43;
      span([a,t,5.38],[a,t,5.22],.232,ironColor);
      light(pt(a,t,4.83),pt(a,t,5.22),.145);
     }
    }
    if(i===panels)continue;
    span([a,x,h],[b,x,k],.228,grey);
    span([a,x,h+.219],[b,x,k+.219],.055,lit);
    span([a,x,.198],[b,x,.198],.198,grey);
    span([a,x,i<4?h-.196:.234],[b,x,i<4?.234:k-.196],.164,grey);
    span([a,x,h],[b,-x,k],.076,grey);
    if(i%2===0)span([a,x,.833],[b,x,.833],.049,grey);
   }
  }
 }
 for(const d of [start,mid,end]){
  span([d,-edge+.4,-1.01],[d,edge-.4,-1.01],.813,0x817966);
  for(const s of [-1,1])span([d,s*half,-1.376],[d,s*half,-.314],.828,0x686255);
 }
}
const ironColor=0x364242;
