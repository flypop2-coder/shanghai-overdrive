import {linear} from './city-geometry.js';
import {joinedEdges} from './street-plan.js';
import {circle,extendPath,frame,len,mix,pt} from './pujiang-detail.js';

const stone=0xc5c0b7,iron=0x41484e,silver=0xadb6b6;
const walkY=.196;

export function footway(k,line,cuts=new Set(),widths={}){
  const borders=joinedEdges(line,q=>2*(widths[line.indexOf(q)]??1.78));
  for(let i=1;i<line.length;i++){
    const u=borders[i-1],v=borders[i],l=len(u.p,v.p);
    const start=cuts.has(i-1)?3.33:0,end=cuts.has(i)?l-3.33:l;
    const point=(s,t)=>mix(mix(u.left,u.right,t),mix(v.left,v.right,t),s/l);
    // Paired curb ramps fall to grade independently on both sides of
    // each entrance. Slope and tactile strip use the same vertices.
    const stops=[start,...(start?[start+1.53]:[]),...(end<l?[end-1.53]:[]),end];
    for(let j=1;j<stops.length;j++){
      const s=stops[j-1],t=stops[j];
      const Y=s===start&&start>0 ? .096 : walkY,H=t===end&&end<l ? .096 : walkY;
      function band(c,d,col,h){
        k.deck.quad(pt(point(s,c),Y+h),pt(point(t,c),H+h),pt(point(t,d),H+h),pt(point(s,d),Y+h),linear(col),
          [[s/4,c],[t/4,c],[t/4,d],[s/4,d]]);
      }
      band(0,1,0xbcbab1,0);
      band(.93,1,0x9a9b95,.007);
      band(.36,.458,0xd8b982,.011);
      for(const z of [0,1]){
        const A=point(s,z),B=point(t,z);
        k.solid.quad(pt(A,-.082),pt(B,-.082),pt(B,H),pt(A,Y),linear(0x858681));
      }
    }
    for(let s=start+2.82;s<end-2.4;s+=9.47){
      k.beam(point(s,.89),point(s+.69,.89),.197,.175,.012,iron);
      for(let j=0;j<8;j++)k.beam(point(s+.06+j*.081,.863),point(s+.06+j*.081,.917),.208,.023,.01,silver);
    }
  }
}
export function approach(k,line,width){
  k.ribbon(extendPath(line),width,.089,0x555658);
  k.ribbon(line,width-.025,.096,0x494b4c,k.solid);
  const e=joinedEdges(line,width);
  for(const s of ['left','right']){
    const q=e.map(v=>v[s]);
    k.ribbon(q,.156,.152,0xb9b6ab,k.solid);
    for(let i=1;i<q.length;i++)k.face(k.solid,q[i-1],q[i],.063,.089,stone);
  }
}

const lawn=0x65804e,ink=0x2c3840,pale=0xe9e4d9,steel=0x59636b,alum=0xc8cecf;
export function pot(k,plants,p,y,w){
  k.block(circle(p,w*.69,12),y,.44,ink);
  k.block(circle(p,w*.74,12),y+.42,.08,0x908774);
  plants.leaf(p,y+.6,w*.71,.33,0x587249);
  for(let i=0;i<18;i++){
    const a=i*2.4,r=w*(.17+.49*plants.rand());
    plants.bloom([p[0]+r*Math.cos(a),p[1]+r*Math.sin(a)],y+.8+plants.rand()*.13,.088,i%3===0?0xfbd78c:0xcc5382);
  }
}
export function shrubBed(k,plants,a,b,width){
  const f=frame(a,b);
  k.beam(a,b,.16,width,.24,0xada69b);
  k.beam(a,b,.4,width-.11,.063,lawn);
  k.face(k.walls,a,b,.19,.92,pale);
  for(let u=.42;u<f.lengthM;u+=.86){
    for(const d of [-.21,.21])plants.leaf(f(u,width*d),.6+plants.rand()*.12,.65,.35+plants.rand()*.24,d>0?0x4a6931:0x647f3e);
  }
}
export function roadName(k,p,q,id,rise=0){
  const f=frame(p,q),l=f.lengthM;
  for(const d of [0,l]){
    const a=f(d);
    k.tube(a,a,.12+rise,3.86+rise,.047,steel);
    k.tube(a,a,.09+rise,.52+rise,.133,alum);
  }
  k.beam(p,q,2.62+rise,.1,1.17,pale);
  for(const s of [-1,1]){
    const line=(a,b,y,h,col)=>k.face(k.solid,f(a,s*.06),f(b,s*.06),y+rise,h,col);
    line(.12,l-.12,3.02,.681,0x195ea7);
    const x=s===1?.42:l-.42,b=l-x;
    k.sign(f(x,.073*s),f(b,.073*s),3.087+rise,.53,id);
    k.sign(f(x,.073*s),f(b,.073*s),2.706+rise,.21,id+1,ink);
  }
}
