import {junctionFrame as street,refugeBeds} from './yincheng-junction.js';
import {linear} from './city-geometry.js';
import {planting} from './river-planting.js';
import {circle,edges,extendPath,frame,mix,pt} from './pujiang-detail.js';
import {footway,approach,pot,shrubBed,roadName} from './lujiazui-footway.js';
import {one as o,jade as j,hang as h,oneCorner,alongYin,alongRing,overYin,overRing,bankBend,bankNorth,bankWest,
  bankArc,bankLink,roundCourt,backDrive,parkingArc,driveLoop} from './yincheng-site.js';

const paving=0xbcb7b0,alum=0xc8cecf,steel=0x59636b,ink=0x2c3840,pale=0xe9e4d9,lawn=0x65804e;
function oneSquare(k,r,plants){
  // Join the arc of the OSM pedestrian area to the tactile paving and
  // leave an uninterrupted approach from each of the two crossings.
  const area=[alongRing[2],alongRing[1],oneCorner[1],...oneCorner.slice(2,5),...alongYin.slice(1,3),
    [649.19,-1897.84],[637,-1912],[607,-1953],[567,-1967],[550,-1963],[520,-1943]];
  k.floor(area,.154,paving);
  k.floor(o.path([[-17,-9],[17,-9],[15,4],[6.4,12.71],[-2,15.37],[-9,10.89],[-16,2]]),.18,0xd4c6b3);
  for(let i=0;i<7;i++){
    const v=1.12+1.97*i,w=15.2-.72*i*i/3;
    k.beam(o(-w,v),o(w,v),.181,.14,.011,0x756458);
    k.beam(o(-w,v+.21),o(w,v+.21),.181,.033,.011,0x9f907d);
  }
  for(const side of [-1,1]){
    const p=o(8.11*side,-.91);
    k.block(circle(p,.86,16),.17,.43,0x734e2e);
    k.tube(p,p,.31,2.83,.111,0x745941);
    for(let n=0;n<4;n++){
      const u=o(side*(8.11+Math.cos(n*3.2)*.59),-1+Math.sin(n*1.45)*.52);
      k.tube(p,u,.97,1.24+.72*n,.054,0x795d40);
      plants.leaf(u,1.31+.76*n,.8,.53,n%2?0x627b3d:0x395735);
    }
    pot(k,plants,o(14.78*side,-5.2),.159,1.19);
    shrubBed(k,plants,o(18.5*side,-6.86),o(22.12*side,-9.93),1.48);
    for(let v=0;v<4;v++){
      const q=o(side*(14.17-1.65*v),1.02+v*2.04);
      k.tube(q,q,.16,.95,.099,steel);
      k.tube(q,q,.78,.94,.106,alum);
    }
  }
  // Mapped tree row 965047425 on the western frontage.
  const row=[[557.119,-1892.494],[538.178,-1922.25]];
  shrubBed(k,plants,...row,1.82);
  for(let i=0;i<=4;i++){
    const q=mix(...row,.044+i*.23);
    k.tube(q,q,.27,4.13,.109,0x745642);
    for(let n=0;n<6;n++)plants.leaf([q[0]+1.16*Math.cos(n*2.4),q[1]+Math.sin(n*2.4)],4.12+plants.rand()*1.78,
      1.74,1.63+plants.rand(),n%2?0x678446:0x557336);
  }
  // Guard station beside the right-hand address panel.
  const station=o(17.32,-6.21);
  k.tube(station,station,.18,3.46,.056,steel);
  const canopy=circle(station,2.06,8);
  edges(canopy,(a,b,i)=>{
    k.solid.tri(pt(a,2.76),pt(b,2.76),pt(station,3.48),linear(i%2?0xb6aca4:0xd2c6bd));
    k.face(k.solid,a,b,2.54,.23,0xa39c9b);
  });
  k.block(o.rect(16.54,-6.79,18.1,-5.7),.17,1.04,steel);
  // Western tenant, set back from the line of trees along the ring.
  const a=o(-41.43,-44.21),b=o(-27.87,-27.4);
  const f=frame(a,b);
  k.face(r.mirror,a,b,.12,6.75,0x557f89);
  for(let i=0;i<=12;i++)k.beam(f(i*1.8-.051),f(i*1.8+.051),.18,.16,6.8,steel);
  k.beam(a,b,5.31,1.5,.36,alum);
}
function jadeCourt(k,plants){
  k.floor(j.path([[-2.25,-4],[43.2,-4],[52,-1.14],[52,13.13],[4,18.62],[1.87,11.12]]),.147,0x9ba09e);
  k.floor(j.rect(9.87,4.2,31.08,15.96),.18,0xb5b2aa);
  for(let x=0;x<=4;x++)k.beam(j(10.16+x*5.14,4.51),j(10.16+x*5.14,15.94),.181,.34,.009,pale);
  for(let v=0;v<4;v++)k.beam(j(9.91,5.31+3.47*v),j(31.04,5.31+3.47*v),.181,.23,.009,pale);
  for(let s of [-1,1]){
    for(let i=0;i<3;i++)pot(k,plants,j(20.48+s*(10.31+2.57*i),6.48-i*.84),.16,.94);
    for(let a=0;a<4;a++){
      const p=j(20.48+6.34*s,8.91+1.84*a);
      k.tube(p,p,.19,.26,.18,ink);
      k.tube(p,p,.26,.84,.069,steel);
      k.tube(p,p,.78,.86,.082,0xffe2ac,k.lights);
    }
  }
  shrubBed(k,plants,j(36,8.63),j(49.34,3.71),1.83);
  const band=j.path([[60,-2],[68,-18],[68,-39],[65,-55],[49,-66]]);
  k.ribbon(band,3.6,.162,0xbcb8b1);
  for(let i=1;i<band.length;i++)shrubBed(k,plants,band[i-1],band[i],1.21);
}

function bankGarden(k,r,plants){
  // Front court, stepped circular fan and parking aisle follow the
  // building operator's ground plan. Its lateral entrance faces the Ring.
  k.floor(h.path([[-38,-7],[-17,14.85],[74.2,16.18],[77,-61],[-40.9,-65]]),.14,0xbdbab2);
  k.floor(h.path([[-39,-8],[-30,7.88],[-18,12.7],[-7,12.32],[-1,8.56],[-3,-5],[-23,-19],[-28,-61],[-42,-61]]),.153,lawn,k.foliage);
  k.floor(h.rect(1.47,-1.36,19.18,15.92),.187,0xdad3c4);
  for(let v=0;v<9;v++)k.beam(h(1.51,1.87*v),h(19.16,1.87*v),.188,.027,.003,0x968e81);
  for(let u=0;u<10;u++)k.beam(h(1.67+u*1.93,.03),h(1.67+u*1.93,15.76),.188,.029,.004,0x9b968f);
  const centre=h(10.32,7.17);
  for(let i=0;i<8;i++){
    const at=(n,r)=>h(10.32+r*Math.cos(n*Math.PI/4),7.17+r*Math.sin(n*Math.PI/4));
    k.deck.tri(pt(centre,.201),pt(at(i,4.63),.201),pt(at(i+.5,2.13),.201),linear(0x88877f));
    k.deck.tri(pt(centre,.201),pt(at(i+.5,2.13),.201),pt(at(i+1,4.63),.201),linear(0xf0e8de));
    k.beam(at(i,4.63),at(i+1,4.63),.194,.078,.008,0x777875);
  }
  for(let u of [3.16,17.47])pot(k,plants,h(u,2.67),.19,.96);
  const c=roundCourt;
  k.floor(circle(c,8.06,44),.161,pale);
  k.ribbon([...circle(c,6.6,42),[c[0]+6.6,c[1]]],.25,.178,0x82796c);
  for(let z of [4.23,8.19,11.94]){
    const arc=Array.from({length:21},(_,i)=>{
      const a=i*Math.PI/40;
      return h(-1.31-(19.26+z)*Math.cos(a),-25.94+(26.71+z)*Math.sin(a));
    });
    k.ribbon(arc,2.17,.176+z*.001,0xb8b5ad);
    k.ribbon(arc,.19,.195+z*.001,0x837970);
  }
  // Keep the ring of the garden accessible, with a smaller inner well.
  k.block(circle(c,3.21,36),.15,.36,0xa49c94);
  k.floor(circle(c,2.81,36),.527,0x485864,r.mirror);
  edges(circle(c,3.08,36),(a,b)=>{
    k.face(k.walls,a,b,.143,.95,pale);
    k.beam(a,b,.519,.25,.101,pale);
  });
  for(let radius of [4.61,5.39])edges(circle(c,radius,38),(a,b)=>k.beam(a,b,.169,.064,.021,steel));
  for(let [a,b]of [[[-37,-56],[-35,-34]],[[-23,-27],[-17,-16]],[[28,3],[44,3]],[[48,4],[54,4]]])
    shrubBed(k,plants,h(...a),h(...b),1.93);
  for(let i=0;i<3;i++)k.bench(h(25+i*9.33,5.11),h(27+i*9.33,5.11),.145);
  // The Jinzhou Street access aligns with the break in the north row.
  const aisle=h.path([[66.8,-73.33],[66.8,-5.92],[63.42,-2.02],[60.89,2.38],[60.89,16.91]]);
  k.ribbon(aisle,5.32,.151,0x666869);
  k.ribbon(h.path([[66.8,-12.2],[84,-12.2],[95,-12.2]]),5.02,.12,0x6c6a67);
  for(let i=0;i<=13;i++)k.beam(h(69.97,-47+i*2.6),h(75.28,-47+i*2.6),.147,.117,.011,pale);
  k.beam(h(75.2,-47),h(75.2,-13.2),.147,.127,.011,pale);
  for(let u of [63.7,69.77]){
    k.block(h.rect(u-.34,-62.53,u+.34,-61.94),.15,1.24,ink);
    k.beam(h(u,-62.14),h(u,-62.62),1.39,.66,.13,0xffbd53);
  }
}


function crossedStreet(k,path,refuge,leftRamp=0){
  // The street renderer owns stripes, lane arrows and stop lines. Extend
  // the walk surface across the asphalt from the dropped kerb to the ramp.
  const [a,b,c,d]=path,bar=frame(b,c),f=frame(a,d);
  k.ribbon(extendPath(path),4.25,.044,0x7f817e);
  for(let [from,to]of [[0,leftRamp],refuge]){
    if(to-from<.1)continue;
    k.ribbon([f(from),f(to)],4.11,.126,paving);
    for(let s of [from+.48,to-.48]){
      k.beam(f(s,-1.91),f(s,1.91),.127,.51,.017,0xd5b775);
      for(let n=-7;n<=7;n++)k.beam(f(s-.18,n*.26),f(s+.18,n*.26),.145,.061,.01,0xe4bf77);
    }
  }
  k.ribbon([bar(bar.lengthM+5.56),d],4.04,.121,paving);
}
export function eastStreets(k,r){
  const plants=planting(12981053);
  oneSquare(k,r,plants);
  jadeCourt(k,plants);
  bankGarden(k,r,plants);
  // Keep both kerb ramps at the turn into the back lane, and keep the
  // two short Jinzhou junction extensions flush under the road paint.
  // Underlay both driveway aprons. The ramp stops 3.33 m either side
  // whereas the drive is 5.83 m wide. Cover the join during tile changes.
  for(const [way,i]of [[alongRing,2],[alongYin,3]]){
    const [a,b,c]=way.slice(i-1,i+2);
    const l=frame(b,a),r=frame(b,c);
    k.ribbon([l(3.68),b,r(3.68)],3.66,.072,paving);
  }
  k.ribbon(extendPath(alongRing.slice(-2)),3.32,.079,paving);
  footway(k,alongRing,new Set([2]));
  footway(k,alongYin,new Set([3]));
  footway(k,bankBend);
  footway(k,bankWest,new Set(),{2:1.58});
  junctionIslands(k,plants);
  const ends=[bankArc,bankNorth];
  for(const [i,line] of ends.entries()){
    const path=line.slice(0,-1);
    const f=frame(path.at(-1),line.at(-1)),stop=f(f.lengthM-6.27);
    path.push(stop);
    if(i)footway(k,path);
    else k.ribbon(extendPath(path),3.51,.181,pale);
    k.ribbon(extendPath([stop,line.at(-1)]),3.45,.043,0x737675);
  }
  k.ribbon(extendPath([bankArc[4],bankNorth[1]]),3.49,.179,pale);
  k.ribbon(extendPath(bankLink),3.53,.183,pale);
  k.ribbon(extendPath(oneCorner.slice(0,-1)),3.69,.167,0xb8b6af);
  k.ribbon(extendPath(oneCorner.slice(-2)),3.59,.102,0xb8b6af);
  for(const points of [parkingArc,driveLoop])approach(k,points,4.29);
  const rear=backDrive.slice(1,-1);
  approach(k,rear,5.83);
  for(const [a,b]of [[backDrive[0],rear[0]],[backDrive.at(-1),rear.at(-1)]]){
    k.ribbon(extendPath([a,b]),5.85,.047,0x717274);
  }
  const turn=circle([587.036,-1974.928],4.883,24);
  approach(k,[...turn,turn[0]],4.19);
  k.block(circle([587.036,-1974.928],2.58,20),.138,.17,lawn);
  for(let i=0;i<5;i++)plants.leaf([586+plants.rand()*2,-1976+plants.rand()*2],.6,1.28,.64,0x517537);
  crossedStreet(k,overYin,[11.64,15.39]);
  crossedStreet(k,overRing,[15.03,30.14],3.52);
  roadName(k,[598.69,-1860.17],[601.67,-1862.23],8);
  roadName(k,[541.31,-1911.96],[543.33,-1908.98],10);
  roadName(k,[668.33,-1877.32],[670.83,-1879.21],13);
  return plants;
}

function junctionIslands(k,plants){
  for(const ring of refugeBeds){
    k.block(ring,.045,.18,0xa49d83);
    k.floor(ring,.232,0x5a763d,k.foliage);
    edges(ring,(a,b)=>k.beam(a,b,.196,.189,.073,0xd39d45));
  }
  for(let x=-6.71;x<2;x+=1.52)for(let z=30.2;z<36.3;z+=1.42)
    plants.leaf(street(x,z),.427,.93,.34,(z+x)%2>1?0x58793a:0x7e923e);
  for(let z=1;z<7.41;z+=1.33)for(let x of [-35.53,-34.1])plants.leaf(street(x,z),.47,.84,.29,0x748b47);
  for(let x=.18;x<4.67;x+=1.49)for(let z of [-30.34,-28.57])plants.leaf(street(x,z),.45,1.02,.32,0x729143);
  for(let x=41;x<81;x+=1.43)plants.leaf(street(x,-1.14+(x-41)*.007),.51,.883,.38,0x677e42);
}
