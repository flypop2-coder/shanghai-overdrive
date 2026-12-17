import {halt} from './dongcheng-bus.js';
import {planting} from './river-planting.js';
import {extendPath,frame,len,mix} from './pujiang-detail.js';
import {footway,pot,shrubBed,roadName} from './lujiazui-footway.js';
import {huaneng as h,finance as w,pavement,energyLoop,energyBack,financeLoop,bankPath,
  busWalk,eastLink,eastCorner} from './dongcheng-site.js';

const cream=0xe9e6dc,stone=0xbcb9af,ink=0x263944,iron=0x657278,blue=0x235881;
function drive(k,path,width){
  // Existing service roads sit on the city datum. Keep through asphalt
  // visible above the forecourt and terminate the raised edges at a turn.
  k.ribbon(extendPath(path),width+.41,.148,stone);
  k.ribbon(extendPath(path,.24),width,.153,0x656764);
}
// Only the paved apron is raised. The short segments between the kerb
// and the road node run underneath the street's asphalt and lane paint.
function driveway(k,path,width,first,last){
  const inner=path.slice();
  const a=frame(path[0],path[1]),b=frame(path.at(-1),path.at(-2));
  inner[0]=a(first);
  inner[inner.length-1]=b(last);
  drive(k,inner,width);
  for(const [f,d]of [[a,first],[b,last]]){
    k.ribbon([f(-.07),f(d-1.4)],width,.053,ink);
    k.ribbon([f(d-1.48),f(d+.04)],width,z=>.052+len(z,f(d-1.48))*.065,0x656764);
  }
}
function forecourt(k,plants){
  k.floor(h.path([[-12.64,13.56],[72.03,13.56],[73.89,-42],[61.3,-73],[-11,-73]]),.127,stone);
  driveway(k,energyLoop,4.79,5.67,5.67);drive(k,energyBack,4.1);
  k.floor(h.rect(-.34,-4.84,63.7,3.15),.179,0xd3cabe);
  for(let x=0;x<63;x+=2.13)k.beam(h(x,0),h(x,3.15),.18,.022,.008,0x9d928d);
  k.floor(h.rect(21.23,8.24,43.64,14.43),.172,0xd4ccc1);
  for(let i of [2,3]){
    k.ribbon(extendPath([pavement[i],energyLoop[i===2?9:8]]),2.36,.183,0xe0dacb);
    for(let j=0;j<4;j++){
      const x=i===2?26.51:38.84,z=8.48+j*.163;
      k.beam(h(x-1,z),h(x+1,z),.187,.094,.009,0xac9a77);
    }
  }
  for(let side of [-1,1]){
    for(let x of [7.78,11.28])pot(k,plants,h(32.45+x*side,1.71),.179,.923);
    for(let i=1;i<=5;i++){
      const x=32.45+side*(6.15+1.38*i);
      k.tube(h(x,2.88),h(x,2.88),.18,.94,.091,iron);
      k.tube(h(x,2.88),h(x,2.88),.91,.98,.097,cream);
    }
  }
  for(let [a,b]of [[-3.83,19.44],[45.12,64.53]]){
    shrubBed(k,plants,h(a,10.42),h(b,10.42),2.16);
    for(let i=a+1.26;i<b-3;i+=5.63)k.bench(h(i,8.79),h(i+2.41,8.79),.148);
  }
  for(let x of [22.91,24.37,25.83]){
    const p=h(x,1.91);k.tube(p,p,.19,9.34,.058,iron);
    k.tube(p,p,9.28,9.44,.092,0xcdba8d);
  }
  for(let i=0;i<=15;i++){
    const v=-9.86-i*2.62;
    k.beam(h(-10.74,v),h(-15.43,v),.142,.11,.012,cream);
  }
  k.floor(h.rect(-15.71,-51,-9.16,-9),.14,0x797b79);
  for(let x of [12,14.57])k.block(h.rect(x,-60.1,x+1.79,-53.66),.125,.65,iron);
}
function bankCourt(k,plants){
  k.floor(w.path([[-16,-23],[-6,3],[13,20],[33,27],[51,26],[88,-11],[72,-40],[42,-44],[-12,-34]]),.134,0xb8b2a9);
  driveway(k,financeLoop,5.32,4.51,6.11);
  const fan=[w(13,8),w(16,14),w(22,17.7),w(28,19.43),w(36,19.51),w(44,17.73),w(49,14.67),w(54,8.22)];
  k.floor([...fan,w(52,2),w(13,2)],.178,0xd0cabb);
  k.ribbon(fan,.13,.184,0x827a71);
  for(let i=0;i<6;i++)k.beam(w(24,13.2+.91*i),w(40,13.2+.91*i),.181,.041,.007,0x848178);
  for(let u of [22.73,41.27]){
    pot(k,plants,w(u,13.9),.181,1.11);
    k.tube(w(u,15.97),w(u,15.97),.18,1.03,.11,ink);
    k.tube(w(u,15.97),w(u,15.97),1.02,1.13,.115,cream,k.lights);
  }
  k.ribbon(extendPath(bankPath),3.17,.151,stone);
  for(let [a,b]of [[[4.6,14.77],[9,17]],[[56,16],[76,.21]]])shrubBed(k,plants,w(...a),w(...b),1.67);
  k.beam(w(42.5,11.27),w(45.9,10.07),.16,.34,2.19,ink);
  k.sign(w(42.79,11.4),w(45.77,10.34),1.51,.48,5,cream);
  k.sign(w(43.85,11.01),w(45.21,10.54),.61,.47,6,cream);
}

// OSM platform node 11068733840, opposite the southbound bank drive.
// Shelter length, frame and bench are estimated from the clear sidewalk.
function stop(k,r){
  const f=halt;
  // The bus bay is on the Huaneng side, local minus v away from traffic.
  const p=(u,v)=>f(u,-v);
  const shell=(x,X,z,Z)=>[p(x,z),p(X,z),p(X,Z),p(x,Z)];
  k.floor(shell(-6.91,7.14,.57,3.93),.192,stone);
  for(let x of [-4.53,-1.67,1.2,4.06])k.tube(p(x,3.22),p(x,3.22),.19,3.08,.083,iron);
  k.face(r.panes,p(-4.49,3.21),p(4.03,3.21),.61,2.12,0x89b0ad);
  for(let y of [.65,1.45,2.63])k.beam(p(-4.49,3.22),p(4.02,3.22),y,.074,.043,metal);
  k.block(shell(-4.89,4.45,.82,3.41),3.02,.18,iron);
  k.beam(p(-4.89,.84),p(4.42,.84),2.62,.11,.5,blue);
  k.sign(p(-2.14,.76),p(2.14,.76),2.687,.356,8,cream);
  k.face(k.lights,p(-4.83,.761),p(4.41,.761),3.067,.036,cream);
  k.bench(p(-3.51,2.67),p(.53,2.67),.202);
  k.beam(p(1.53,3.17),p(3.71,3.17),.69,.11,1.77,blue);
  k.sign(p(1.62,3.081),p(3.65,3.081),1.94,.32,7,cream);
  k.face(k.walls,p(-4.45,3.23),p(4.06,3.23),.15,2.84,iron);
}
const metal=0xb6c3c6;
function cross(k,index){
  const a=pavement[index-1],b=pavement[index],c=pavement[index+1];
  const f=frame(b,a),g=frame(b,c);
  const x=index===5?5.42:3.83;
  footway(k,[a,f(x+2.1)]);
  footway(k,[g(x+2.1),c]);
  for(const end of [f,g]){
    const p=end(x),q=end(x+2.25);
    k.ribbon([p,q],3.56,z=>.085+len(p,z)*.052,stone);
    k.beam(end(x+1.49,-1.58),end(x+1.49,1.58),.172,.39,.009,0xd6b85e);
  }
  k.ribbon([f(x+.11),b,g(x+.11)],3.48,.058,0x707273);
  if(index===5){
    // The Yinzhou arm already has a crossing in the district paint file.
    const d=frame(f(3.16),g(3.16));
    for(let i=0;i<6;i++){
      const j=.53+i*1.05;
      k.beam(d(j,-1.7),d(j,1.7),.107,.4,.009,0xcac9bd);
    }
  }
}
export function dongchengStreets(k,r){
  const plants=planting(166332796);
  forecourt(k,plants);bankCourt(k,plants);
  northbound(k,plants);
  const start=frame(pavement[1],pavement[2]);
  k.ribbon(extendPath(pavement.slice(0,2)),3.58,.071,ink);
  k.ribbon([pavement[1],start(4.26)],3.58,.082,stone);
  footway(k,[start(3.21),...pavement.slice(2,5)]);
  cross(k,5);cross(k,7);footway(k,pavement.slice(8));
  k.ribbon(extendPath(eastCorner),3.13,.17,stone);
  k.ribbon([eastLink[0],eastLink[1],eastLink[2],mix(eastLink[2],eastLink[3],.27)],2.97,.171,stone);
  k.ribbon([eastLink[2],eastLink[3],eastLink[4],financeLoop[8]],2.94,.056,0x656966);
  k.ribbon([mix(eastLink[4],financeLoop[8],.74),financeLoop[8]],2.71,.137,stone);
  k.ribbon(extendPath(busWalk),3.12,.169,stone);
  stop(k,r);
  roadName(k,[723.27,-1630.81],[726.81,-1632.79],9);
  roadName(k,[767.08,-1539.18],[770.91,-1541.36],11);
  return plants;
}

// Survey line crosses the northbound lanes just west of the stairs.
// Fit uprights into the reserve and the narrow strip outside the tactile path.
function northbound(k,plants){
  const edge=[[-10,37.56],[1.82,37.36],[27.42,36.98],[35.9,37.26],[42.78,37.99],[48.86,38.93]];
  const rail=edge.map(([x,z])=>h(x,z-.44));
  k.ribbon(edge.map(p=>h(...p)),1.44,.235,0x939184,k.solid);
  for(let j=1;j<edge.length;j++){
    const A=h(...edge[j-1]),B=h(...edge[j]),f=frame(A,B),L=f.lengthM;
    k.beam(A,B,.077,1.54,.185,0xbeb8a5);
    k.beam(A,B,.252,1.21,.06,0x68713c);
    for(let s=.4;s<L;s+=.72)plants.leaf(f(s,.17),.41,.58,.23+plants.rand()*.094,s%1>.51?0x687f3f:0x83964a,.51);
    const a=rail[j-1],b=rail[j],n=Math.ceil(L/2.82);
    k.beam(a,b,.46,.073,.07,cream);
    for(let i=0;i<n;i++){
      const p=mix(a,b,i/n);
      k.tube(p,p,.28,1.33,.042,cream);
      for(let l=0;l<10;l++){
        const v=mix(a,b,(i+l/10)/n),q=mix(a,b,(i+(l+1)/10)/n);
        const high=t=>1.19+.213*Math.sin(Math.PI*t/10);
        k.tube(v,q,high(l),high(l+1),.034,cream);
        if(l)k.tube(v,v,.47,high(l),.021,cream);
      }
    }
    k.face(k.walls,a,b,.17,1.19,iron);
  }
  const span=frame(h(47.41,38.76),h(47.41,15.37)),L=span.lengthM;
  for(const u of [0,L]){
    const p=span(u);
    k.tube(p,p,.08,.65,.397,iron,k.solid,12);
    k.tube(p,p,.65,8.4,.164,metal,k.solid,10);
    for(const z of [1.1,5.66,6.18,7.51])k.tube(p,p,z,z+.129,.195,ink);
  }
  for(let z of [-.47,.47]){
    for(let y of [5.89,7.54])k.tube(span(0,z),span(L,z),y,y,.087,metal);
    for(let i=0;i<16;i++){
      const a=span(i*L/16,z),b=span((i+1)*L/16,z);
      k.tube(a,a,5.89,7.54,.041,iron);
      k.tube(a,b,i%2?5.89:7.54,i%2?7.54:5.89,.047,metal);
      k.beam(span(i*L/16,-.49),span(i*L/16,.49),5.8,.091,.12,iron);
    }
  }
  // Read from the south, including the aluminium stiffeners on the back.
  for(const [u,ids,width]of [[4.96,[25,27],7.84],[18.67,[23,13],7.45]]){
    const a=u-width/2,b=u+width/2;
    k.beam(span(a,.52),span(b,.52),5.49,.13,3.21,cream);
    k.face(k.solid,span(a,.601),span(b,.601),5.55,3.09,0x164b86);
    for(const [j,id]of ids.entries()){
      const y=7.12-1.46*j,lo=a+(width-(id===27?3.12:5.28))*.5;
      k.sign(span(lo,.621),span(2*u-lo,.621),y+.51,.84,id,cream);
      k.sign(span(lo,.621),span(2*u-lo,.621),y+.038,.347,id+1,cream);
    }
    for(let j=1;j<5;j++)k.tube(span(a+j*width/5,.43),span(a+j*width/5,.43),5.59,8.61,.062,metal);
  }
}
