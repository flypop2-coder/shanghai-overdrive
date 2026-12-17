import {frame,pt,circle,edges} from './pujiang-detail.js';
import {gallery,mapBank,runLine} from './pujiang-sites.js';
import {WHITE} from './city-geometry.js';

const stoneTint=0xfbfaf6, trim=0xc5c5bb;
function westMirror(k){
  const {face,polished,beam,lights,box}=k;
  // The mapped wall spans 54.5 m. A projecting granite frame carries the
  // nominal 55 m gallery. The two clear openings are 6 and 12 metres high.
  const front=frame([-425.10,-1611.45],[-424.90,-1556.45]);
  for(const [base,h] of [[7.05,6],[14.34,12]]){
    const a=front(0,.31),b=front(55,.31);
    polished.quad(pt(a,base),pt(b,base),pt(b,base+h),pt(a,base+h),WHITE);
    for(let j=0;j<=18;j++){
      const x=j*55/18;
      box(front(x,.36),base,.136,.063,h,0x3e535a);
      box(front(x,.43),base,.025,.028,h,0xa8b9b6);
    }
    for(const y of [base,base+h-.13])beam(front(0,.36),front(55,.36),y,.17,.13,0x344444);
    for(const end of [0,55])beam(front(end,.58),front(end,-5),base,.35,h,trim);
  }
  for(const [base,h] of [[6.1,.95],[13.05,1.29],[26.34,1.13]]){
    beam(front(-.48,.18),front(55.48,.18),base,1,h,stoneTint);
    face(lights,front(-.1,.69),front(55.1,.69),base+.038,.034,0xffeac6);
  }
  for(const end of [-.39,55.39])box(front(end,.35),.1,.81,.75,27.37,stoneTint);
  face(k.solid,front(0,.1),front(55,.1),.1,6,0x515053);
  for(let i=0;i<132;i++){
    const p=front((i+.5)*55/132,.43);
    box(p,.08,.6,.205,6.04,i%4?0xd0d0c9:0xc0c2b8);
  }
  // Low landing, flanking stone cheeks, and a run of visible treads at the north return.
  for(let i=0;i<36;i++){
    const x=-447.2+i*.46;
    box([x,-1614.83],.08,.47,5,.17*(i+1),0xe3dfd8);
  }
  for(const z of [-1617.4,-1612.27]){
    const a=[-447.43,z],b=[-431.03,z];
    k.solid.quad(pt(a,.17),pt(b,.17),pt(b,7.24),pt(a,1.19),[.78,.77,.73]);
    k.tube(a,b,1.2,7.25,.085,0xbab9ae);
    k.walls.quad(pt(a,.13),pt(b,.13),pt(b,7.24),pt(a,1.19));
  }
  k.ribbon([[-447.43,-1614.83],[-431.03,-1614.83]],5.06,([x])=>.256+(x+447.43)*.371,stoneTint);
  k.block([[-431,-1617.5],[-420,-1617.5],[-420,-1612],[-431,-1612]],0,6.26,trim);
  k.floor([[-431.1,-1617.5],[-420,-1617.5],[-420,-1612],[-431.1,-1612]],6.29);
  k.railing([[-431,-1617.4],[-420,-1617.4],[-420,-1612],[-431,-1612]],6.29);
}

function museum(k){
  const {floor,beam,face,stone,glass,sign,lights}=k;
  edges(gallery,(a,b,i)=>{
    const f=frame(a,b),L=f.lengthM;
    const height=i===15?27.47:30;
    face(stone,a,b,-.47,height+.47,stoneTint,6.4);
    beam(f(0,.012),f(L,.012),height-.26,.26,.29,0xeeeae3);
    if(L<6||i===15)return;
    for(const y of [6.58,13.6,20.74,27.44])beam(f(0,.02),f(L,.02),y,.039,.054,0x989995);
    if(i===11||i===10||i===14||i===5||i===8){
      const east=i===11;
      const start=L*(east?.27:.12),end=L*(east?.76:.91);
      // Strip windows, east-facing picture windows, and the sheltered entrance.
      for(const [y,l,r,h] of [[.28,start,end,5.7],[8.2,L*.18,L*.75,3.6],[15.23,L*.55,L*.87,3.43],[22.35,L*.1,L*.42,4.07]]){
        if(i!==11&&y>10&&i!==10)continue;
        const count=Math.ceil((r-l)/2.3);
        face(glass,f(l,.041),f(r,.041),y,h,0x445963);
        for(let j=0;j<=count;j++){
          const u=l+(r-l)*j/count;
          beam(f(u-.042,.09),f(u+.042,.09),y,.18,h,0x393e3e);
        }
        for(const v of [y-.06,y+h])beam(f(l-.1,.19),f(r+.1,.19),v,.47,.13,0xbdc1b9);
        if(y<1){
          beam(f(l,.19),f(r,.19),3.3,.09,.12,0x747975);
          beam(f(l-1.1,1.82),f(r+1.1,1.82),5.97,3.68,.27,0xbdbfb8);
          face(lights,f(l,3.67),f(r,3.67),6,.064,0xffedc6);
          for(const x of [l+.55,r-.55]){
            beam(f(x-.15,3.38),f(x+.15,3.38),.12,.29,5.91,0xe1ded3);
          }
        }
      }
      if(east){
        sign(f(.6,.21),f(11,.21),25,3.22,2,0xa3322a);
        sign(f(L*.34,.095),f(L*.66,.095),6.87,1.03,0,0x433932);
      }
    }
  });
  floor(gallery,30,stoneTint,stone);
  // Setback roof volumes and the long light well seen in the 2026 survey.
  function roof(x,z,w,d,h,col){
    k.block([[x,z],[x+w,z],[x+w,z+d],[x,z+d]],30.03,h,col,stone);
  }
  roof(-421,-1601,55,30,1.16,0xcccbc3);
  roof(-405,-1620,14,11,1.8,0xbfc0bb);
  for(let j=0;j<12;j++)beam([-420,-1599+j*2.34],[-419,-1599+j*2.34],31.2,.56,.27,0x777e7d);
  for(let j=0;j<5;j++)beam([-405+j*3.25,-1611],[-405+j*3.25,-1563],31.23,.26,.16,0xeeeeea);
  const north=frame(gallery[14],gallery[15]);
  sign(north(31,.24),north(39,.24),23.23,3.66,2,0x922e26);
  const entrance=frame(gallery[10],gallery[11]);
  sign(entrance(10,.27),entrance(32,.27),6.94,1,1,0x413c37);
  westMirror(k);
}

export const museumTrees=[
  [-449,-1608,6,4.1],[-447,-1570,6.4,4.5],[-447,-1562,6,4],[-447,-1554,5.6,3.8],
  [-440,-1541,7,5.1],[-443,-1537,6.6,4.8],[-434,-1544,6,4.6],
  [-329,-1613,8,5],[-322,-1607,6.3,5.1],[-337,-1625,6.8,4.8],
  [-462,-1664,7,5.5],[-461,-1659,7.5,5],[-463,-1653,8,5.6],[-464,-1643,6.8,5],[-465,-1634,8.1,5.1],
  [-433,-1508,6.2,4.3],[-432,-1501,6,5],[-436,-1512,8,5.1],[-437,-1518,8,5.4],
];
export function artBank(k){
  museum(k);
  const {floor,face,beam,ribbon,solid,lights,box,tuft}=k;
  // Paving terminates on the mapped quay, without extending out over the river.
  const inner=[[-467,-1464],[-476,-1506],[-482,-1545],[-483,-1573],[-482,-1608],[-472,-1662]];
  floor([...mapBank,...inner],.13,0xe3e1da);
  k.railing(mapBank,.13);
  for(let i=1;i<mapBank.length;i++)face(solid,mapBank[i-1],mapBank[i],-1,1.13,0x988f80);
  const plaza=[[-499,-1609],[-455,-1610],[-450,-1620],[-383,-1642],[-350,-1627],[-320,-1581],[-314,-1559],[-384,-1520],[-425,-1508],[-450,-1521],[-490,-1517],[-499,-1546]];
  floor(plaza,.049,0xfdfdf9);
  ribbon([[-489,-1503],[-442,-1519],[-386,-1512.6]],5,.053,0xe9e7e2);
  ribbon([[-370,-1543],[-374,-1529],[-386,-1512.6]],6,.054,0xf2eeea);
  // White kerbs and relief joints follow the actual road curve, leaving
  // both 3.5 m vehicle lanes at their registered eight-centimetre height.
  const road=[[-443.1,-1697.8],[-462.1,-1603],[-462.1,-1581.2],[-459,-1559.4],[-454.4,-1541.3],[-414.8,-1442.3]];
  const outskirts=ribbon(road,7.58,.038,0x8e9187,solid);
  for(const side of ['left','right']){
    const kerb=outskirts.map(e=>e[side]);
    for(let i=1;i<kerb.length;i++)beam(kerb[i-1],kerb[i],.055,.245,.089,0xc2bfae);
  }
  // Set narrow joints between successive courses of granite on the west plaza.
  for(let j=0;j<8;j++){
    const z=-1605+j*6.35;
    beam([-452,z],[-426,z],.051,.048,.008,0xa5aaa5);
    for(const x of [-449,-433])box([x,z],.052,.43,.29,.015,0x585954);
  }
  ribbon(runLine,5.15,.179,0x6b736f,solid);
  ribbon(runLine,2.42,.192,0xb25042,solid);
  // A flat support mesh follows the coloured wearing surface.
  ribbon(runLine,5.15,.175,0xb9b8a9);
  for(let i=0;i<3;i++){
    const a=runLine[2+i*3],b=runLine[3+i*3],f=frame(a,b);
    const u=f.lengthM*.4;
    k.signs.quad(pt(f(u,-.84),.203),pt(f(u,.84),.203),pt(f(u+1.75,.84),.203),pt(f(u+1.75,-.84),.203),
      WHITE,[[0,.3],[1,.3],[1,.4],[0,.4]]);
  }
  const beds=[[-452,-1606,2,25],[-451,-1573,2,20],[-442,-1558,9,3],[-490,-1544,5,18],[-491,-1616,5,22],[-364,-1546,8,2]];
  for(const [x,z,w,d] of beds){
    const r=[[x,z],[x+w,z],[x+w,z+d],[x,z+d]];
    k.block(r,.07,.22,0x9e998f);
    floor(r,.30,0x536b3b,solid);
    for(let i=0;i<Math.ceil(w*d*.52);i++){
      const p=[x+.3+(w-.6)*((i*.61)%1),z+.34+(d-.68)*((i*.379)%1)];
      tuft(p,.3,.52,.31+.15*Math.cos(i),[0x637e3e,0x567348,0x85a14e,0x967881][i%4],6);
    }
  }
  for(let i=0;i<8;i++){
    const z=-1644+i*22,x=z< -1610?-486: z> -1520?-477:-493;
    const p=[x,z];box(p,.13,.127,.127,3.95,0x424d4b);
    beam(p,[x+.92,z],4.06,.22,.126,0x3c4345);
    k.block(circle([x+.61,z],.136,8),4.01,.05,0xffe7c4,lights);
    if(i%2===0)k.bench([x+1.4,z+2],[x+1.4,z+5.23],.159);
  }
  // Interspersed low flowers and fine leaves along the western forecourt.
  for(let j=0;j<215;j++){
    const p=[-451.9+(j*23%41)*.043,j<125?-1605.8+j*.195:-1572.7+(j-125)*.207];
    const top=.66+.24*Math.sin(j*3.2);
    k.tube(p,[p[0]+.084,p[1]],.35,top,.014,0x467031,solid,3);
    tuft([p[0]+.084,p[1]],top,.083,.086,[0xffc2c6,0xfaf7ef,0xe79bcf,0x996091][j%4],5);
  }
  // Low wayfinding wall on the southern approach, outside pedestrian desire lines.
  const f=frame([-417,-1510],[-406,-1514]);
  beam(f(0),f(11),.1,.53,1.74,0xd2d1c9);
  k.sign(f(3.7,.28),f(10.45,.28),.88,.71,0,0x443e39);
  k.sign(f(3.7,.28),f(10.45,.28),.49,.27,1,0x443e39);
  k.sign(f(.42,.29),f(3,.29),.59,.97,2,0xa42823);
}
