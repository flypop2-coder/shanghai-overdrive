import {linear} from './city-geometry.js';
import {edges,frame,mix,pt,circle} from './pujiang-detail.js';
import {aiaFoot,towerHeight,theatre as p,theatreFoot,galleryWings,foyerLevel} from './river-culture-sites.js';
import {publicRoom,steps} from './culture-finishes.js';

export const aiaCaptions=['AIA','友邦金融中心','AIA FINANCIAL CENTER','北外滩友邦大剧院','NORTH BUND AIA GRAND THEATRE',
  '大剧场','售票处   BOX OFFICE','2F','3F','东大名路 889 号'];
const steel=0xa5b4b8,trim=0x324455,limestone=0xe5dcca,bronze=0xb58555,blue=0x638293;
const glow=0xffc573,sky=0x81c8f5,mark=0xfaf8ed;
const hallY=foyerLevel;
function tower(k,room){
  const outline=aiaFoot;
  // The 12 doglegs are the measured wall changes, not a rotated box.
  // The office floors start above four levels of the retail podium.
  edges(outline,(a,b,i)=>{
    const f=frame(a,b),l=f.lengthM,n=Math.max(1,Math.round(l/1.49)),wide=l>30;
    const front=i===5||i===11;
    const glass=(u,v,y,h,floor,count,col)=>{
      const left=i*43+u*n/l,right=i*43+v*n/l;
      room.office.quad(pt(f(u),y),pt(f(v),y),pt(f(v),h),pt(f(u),h),linear(col),
        [[left,floor],[right,floor],[right,floor+count],[left,floor+count]]);
    };
    glass(0,l,.12,21.6,0,4,0x364957);
    glass(0,l,21.6,166.8,4,33,wide?0x738fa0:0x344b5e);
    const B=wide?[0,Math.round(n*.39)*l/n,l]:[0,l];
    const high=x=>wide?(front?x>l*.39:x<l*.39)?towerHeight:177.8:174.6;
    for(let j=1;j<B.length;j++){
      const u=B[j-1],v=B[j],h=high((u+v)/2);
      glass(u,v,166.8,h,37,3,0x546978);
      k.beam(f(u),f(v),h-.29,.52,.29,steel);
    }
    for(let j=0;j<n;j++){
      const s=j*l/n,h=high(s+.4);
      k.beam(f(s,-.14),f(s,.39),.16,wide&&j%3===0?.168:.084,h-.21,j%3===0?0xbdc7c8:0x778e99);
      if(wide&&j%6===0)k.face(k.lights,f(s-.036,.405),f(s+.036,.405),21.65,h-22,0x7c99b4);
    }
    if(wide){
      for(const floor of [10,20,30,37]){
        const y=21.6+(floor-4)*4.4;
        k.beam(a,b,y-.31,.54,.23,steel);
        if(floor<37)for(let j=1;j<=6;j++)k.beam(a,b,y-.34-j*.51,.112,.079,trim);
      }
      const mid=front?l*.7:l*.232;
      k.sign(f(mid-6.18,.66),f(mid+6.18,.66),171.72,6.28,0,mark);
      k.beam(f(l*.5-8,.3),f(l*.5+8,.3),.12,.48,6.3,0x253747);
      for(let m=-3;m<=3;m++)k.beam(f(l/2+1.82*m-.05,.69),f(l/2+1.82*m+.05,.69),.14,.18,5.49,steel);
      k.beam(f(l/2-10,2.5),f(l/2+10,2.5),5.67,5,.41,steel);
      k.sign(f(l/2-5,5.02),f(l/2+5,5.02),5.14,1.2,1);
    }
  });
  k.floor(outline,168.24,0x667375,k.solid);
  const f=frame(aiaFoot[5],aiaFoot[6]);
  k.block([f(10,-12),f(37,-12),f(37,-37),f(10,-37)],168.22,4.5,0x9a9b92);
  for(let j=0;j<7;j++)k.beam(f(11+3.9*j,-13),f(11+3.9*j,-34),172.73,2.68,.26,0x747779);
}

function mall(k,room,buildings){
  for(const [index,ring] of galleryWings.entries()){
    const height=[24.3,25.1,26.6,23.6][index];
    buildings.push({ring,height,base:0});
    k.floor(ring,height,0x888983,k.solid);
    const cx=ring.reduce((sum,a)=>sum+a[0],0)/ring.length,cz=ring.reduce((sum,a)=>sum+a[1],0)/ring.length;
    const planter=ring.map(a=>mix(a,[cx,cz],.29));
    k.block(planter,height,.24,0x5f8149);
    edges(ring,(a,b)=>{
      const f=frame(a,b),l=f.lengthM,n=Math.ceil(l/4.6);
      k.face(room.mirror,a,b,.14,6.3,0x364b56);
      for(let j=0;j<n;j++){
        const u=l*j/n,v=l*(j+1)/n;
        k.beam(f(u-.064),f(u+.064),.15,.25,6.28,steel);
        for(let r=0;r<4;r++){
          const y=6.4+(height-6.4)*r/4,Y=6.4+(height-6.4)*(r+1)/4;
          const q=pt(f((u+v)/2,.77),(y+Y)/2);
          const corners=[pt(f(u),y),pt(f(v),y),pt(f(v),Y),pt(f(u),Y)];
          for(let i=0;i<4;i++)room.mirror.tri(corners[i],corners[(i+1)%4],q,linear([0x718c9b,0x88a7b8,0xb3c7cd,0x6f8a9b][i]));
        }
      }
      for(const y of [6.34,height-.15])k.beam(a,b,y,.4,.26,steel);
      k.face(k.lights,a,b,6.16,.064,glow);
    });
  }
  // The glazed corner cylinders bookend the faceted shopfronts.
  for(const [x,z,r,h] of [[-9,-133,8.1,27.3],[103,-132,7.8,30.8],[-10,-62,6.7,24.6]]){
    const a=circle(p(x,z),r,32),b=circle(p(x,z),r+2,32);
    for(let j=0;j<a.length;j++){
      const t=(j+1)%a.length;
      room.mirror.quad(pt(a[j],.14),pt(a[t],.14),pt(b[t],h),pt(b[j],h),linear(blue));
      k.tube(a[j],b[j],.14,h,.051,steel);
      for(let i=1;i<=6;i++)k.tube(mix(a[j],b[j],i/6),mix(a[t],b[t],i/6),h*i/6,h*i/6,.09,steel);
    }
    k.floor(b,h,0xaab9bf,k.solid);
  }
}

// Main stage to the west. Guest spaces wrap a round-ended volume behind
// the diagonally cut glass entry on the East Daming Road / Gongping corner.
function foyer(k,r,buildings){
  const h=hallY,ring=theatreFoot,brass=0x936638;
  const shell=[[0,-7.9],[39,-7.9]];
  for(let j=1;j<=40;j++){
    const t=Math.PI*.5-j*Math.PI/40;
    shell.push([39+22*Math.cos(t),-23+15.1*Math.sin(t)]);
  }
  shell.push([-9.9,-38.1]);
  const inner=p.path(shell);
  buildings.push({ring:inner,base:0,height:22.9});
  k.floor(ring,h,0xd8cbbc);
  k.floor(ring,23.85,0x858a84,k.solid);
  k.floor(ring,23.43,0xe1bc8d,r.wood);
  edges(inner,(a,b,i)=>{
    const f=frame(a,b),l=f.lengthM;
    k.face(r.wood,a,b,h,23.42,0xad6935);
    const n=Math.max(2,Math.round(l/.59));
    for(let j=0;j<n;j++){
      const s=j*l/n;
      // Each fin is tapered in plan. Shifting the centre of the curves
      // in height makes the ribs turn around the three-storey foyer.
      const rib=(m,d)=>pt(f(s+d,.36+.22*Math.sin(m*.88+i*.37)),h+23.2*m/12);
      for(let m=0;m<12;m++){
        const u=rib(m,0),v=rib(m+1,0);
        r.wood.quad(u,v,rib(m+1,.21),rib(m,.21),linear(0xf9d396));
        r.wood.quad(pt(f(s-.16),u[1]),u,v,pt(f(s-.16),v[1]),linear(0xc38b56));
      }
      k.face(k.lights,f(s+.204,.69),f(s+.25,.69),.36,22.8,0xffb955);
    }
  });
  // A walkable gallery and a second run of steps, right at the curtain wall.
  const gs=[h,6.49,12.79];
  for(let j=1;j<=2;j++){
    const y=gs[j],forward=j===1;
    const deck=forward?p.rect(28.88,-6.85,51,-.62):p.rect(7,-6.85,17.12,-.62);
    k.floor(deck,y,0xf2e1cb);
    k.floor(deck,y-.32,0xecdbc0,r.wood);
    edges(deck,(a,b)=>{
      k.face(r.wood,a,b,y-.32,.31,0xe3c89e);
      k.face(k.lights,a,b,y-.37,.042,glow);
    });
    const a=forward?17:29,b=forward?29:17,d=forward?-2.25:-5.21;
    steps(k,p(a,d),p(b,d),gs[j-1],y,2.56,36,0xe5ceaa,true);
    const left=forward?29:7,right=forward?51:17;
    for(const side of [-6.82,-.64])k.railing([p(left,side),p(right,side)],y,1.06,false);
    const stop=forward?right:left;
    k.railing([p(stop,-6.8),p(stop,-.64)],y,1.06,false);
    const q=forward?1:-1;
    k.beam(p(stop,-6.4),p(stop,-4.18),y+1,.086,1.15,0x443525);
    k.sign(p(stop-.086*q,forward?-6.23:-4.35),p(stop-.086*q,forward?-4.35:-6.23),y+1.15,.82,6+j);
  }
  // Box office, entry consoles and the radial ceiling over the lobby.
  k.beam(p(36,-6.78),p(43,-6.78),h,1.7,1.04,0x957255);
  k.beam(p(36,-6.78),p(43,-6.78),h+1.04,1.95,.085,0xd3ae6d);
  k.beam(p(35.7,-6.21),p(43.5,-6.21),3.02,.16,1.33,0x494138);
  k.sign(p(36.5,-6.09),p(42.5,-6.09),3.21,.86,6);
  for(const u of [8.8,15.2,29.5,42,50]){
    const H=u<17?12.52:6.22;
    k.tube(p(u,-6.62),p(u,-6.62),h,H,.148,brass);
    k.tube(p(u,-.97),p(u,-.97),h,H,.132,brass);
  }
  for(const side of [-1,1]){
    const x=side<0?5.3:54;
    const a=p(x,-6.89),b=p(x+4.8,-6.89);
    k.beam(a,b,.18,.34,4.33,0x503625);
    for(let j=0;j<4;j++){
      const u=x+.12+j*1.15;
      k.beam(p(u,-6.64),p(u+1.09,-6.64),h,.08,3.05,0x76422e);
      k.beam(p(u+.98,-6.54),p(u+1.021,-6.54),1.12,.047,.71,steel);
    }
    k.sign(p(x+1.11,-6.61),p(x+3.58,-6.61),3.49,.71,5);
  }
  // The ribbed auditorium has an illuminated threshold facing the foyer.
  for(let i=0;i<30;i++){
    const arc=(j,R)=>{const t=(j-15)*.029;return p(39+(22+R)*Math.cos(t),-23+(15.1+R)*Math.sin(t));};
    const a=arc(i,1.13),b=arc(i+1,1.13);
    k.face(r.wood,a,b,h,4.56,0x734324);
    k.face(k.lights,arc(i,1.19),arc(i+1,1.19),4.46,.078,glow);
    k.floor([arc(i,.4),arc(i+1,.4),arc(i+1,1.21),arc(i,1.21)],4.78,brass,r.wood);
    k.face(k.walls,a,b,h,4.49,0xffffff);
  }
  for(let j=0;j<8;j++){
    const z=-28.09+j*1.44;
    k.beam(p(62.22,z),p(62.22,z+1.39),h,.104,3.18,0x4b3027);
    k.beam(p(62.29,z+.12),p(62.29,z+1.28),h+.64,.075,2.51,0x382c2b);
    k.beam(p(62.36,z+.15),p(62.36,z+.19),1.06,.06,.84,bronze);
  }
  k.beam(p(62.37,-29.4),p(62.37,-16.5),3.39,.18,1.32,brass);
  k.sign(p(62.49,-20.98),p(62.49,-25.03),3.58,.93,5);
  for(const z of [-29.58,-16.31]){
    k.beam(p(62.24,z),p(62.29,z+.15),h,.21,4.61,steel);
    k.tube(p(62.37,z),p(62.37,z),.35,4.72,.047,glow,k.lights);
  }
  for(const z of [-28.7,-17.2]){
    k.beam(p(65.7,z),p(69.3,z),h,.48,.88,brass);
    k.beam(p(65.7,z),p(69.3,z),h+.88,.49,.068,limestone);
  }
  for(let j=0;j<4;j++){
    const x=36.7+j*1.7;
    k.beam(p(x,-6.43),p(x+.64,-6.43),1.26,.44,.033,0x402c23);
    k.beam(p(x,-6.52),p(x+.64,-6.52),1.28,.056,.38,0x402c23);
    k.face(k.lights,p(x+.04,-6.48),p(x+.6,-6.48),1.31,.31,0x447197);
    k.box(p(x+.33,-6.26),1.27,.25,.18,.065,steel);
  }
  for(let i=0;i<5;i++){
    k.beam(p(66,-23+i*2.4),p(67.9,-23+i*2.4),h,.43,.91,brass);
    k.box(p(67.45,-23+i*2.4),h+.91,.49,.39,.13,0x33414b);
  }
  for(let i=0;i<37;i++){
    const x=i*1.83;
    k.beam(p(x,-.21),p(x,-7.52),23.02,.34,.4,limestone);
    k.face(k.lights,p(x-.039,-.21),p(x-.039,-7.5),23,.068,glow);
  }
  for(let j=0;j<21;j++){
    const angle=(j-10)*.085,at=(l)=>p(39+l*Math.cos(angle),-23+l*Math.sin(angle)*.59);
    k.beam(at(20),at(39),23.02,.43,.4,limestone);
    k.face(k.lights,at(20.1),at(39),22.94,.09,glow);
  }
  for(let i=0;i<3;i++){
    const z=-22.3-i*7.6;
    k.beam(p(81.9,z-2),p(81.9,z+2),.25,.6,1.1,bronze);
  }
  edges(ring,(a,b,i)=>{
    const f=frame(a,b),l=f.lengthM,main=i===1;
    const n=Math.ceil(l/2.13);
    if(main){
      r.screen(a,b,4.24,19.32,n,true);
      for(const [u,w] of [[0,l/2-4.4],[l/2+4.4,l]])r.screen(f(u),f(w),h,4.05,4);
      for(const sign of [-1,1]){
        const s=l/2+sign*4.4;
        k.beam(f(s,-.45),f(s,.08),h,.16,4.04,brass);
        k.beam(f(s,-1.56),f(s,-.43),h,.1,3.14,steel);
        k.face(r.panes,f(s,-1.58),f(s,-.45),h,3.12,blue);
      }
      for(let j=-2;j<=2;j++){
        const u=l/2+j*2.21;
        k.beam(f(u,-.17),f(u,.17),h,.13,4.04,steel);
        if(j!==2)k.beam(f(u),f(u+2.2),3.3,.28,.72,trim);
      }
      k.beam(f(1.08,.37),f(l-1.08,.37),4.08,.49,2.19,0x203443);
      k.sign(f(3.25,.64),f(l-3.25,.64),4.91,1.18,3);
      k.sign(f(4.49,.64),f(l-4.49,.64),4.29,.42,4);
      k.beam(f(.1,1.44),f(l-.1,1.44),6.32,3.23,.28,steel);
      for(let j=0;j<8;j++)k.face(k.lights,f(j*2.68+1,3.05),f(j*2.68+2.84,3.05),6.29,.09,glow);
    }else{
      r.screen(a,b,h,23.46,n);
      if(i>=3)k.face(r.mirror,a,b,4.6,18.86,blue);
    }
    for(let j=0;j<n;j+=3){
      const t=j*l/n;
      const base=main&&j>0?6.6:.13;
      k.beam(f(t-.088,.31),f(t+.088,.31),base,.65,23.6-base,steel);
    }
    for(let j=main?4:1;j<=12;j++){
      const h=j*1.96;
      k.beam(f(0,.16),f(l,.16),h,.61,.16,trim);
      k.face(k.lights,f(0,.491),f(l,.491),h+.03,.104,i<=2?sky:0x414e53);
    }
    k.beam(a,b,23.62,.4,.36,steel);
  });
  k.block(p.rect(4,-37.6,38,-7.9),23.86,4.24,0x83946a);
  for(let j=0;j<31;j++)k.beam(p(43+j,-37),p(43+j,-9.5),24.11,.37,1.04,steel);
}
export function aiaCentre(k,night){
  const r=publicRoom(k);
  const buildings=[{ring:aiaFoot,height:towerHeight,base:0}];
  k.floor(p.path([[-18,-146],[100,-147],[112,-126],[115,-43],[115,3],[113,20.6],[94,19.9],[51,19.9],[-13,19.7],[-21,-98]]),.145,0xbdb9af);
  tower(k,r);mall(k,r,buildings);foyer(k,r,buildings);
  for(let j=-3;j<=4;j++){
    const v=75+3.6*j;
    k.beam(p(v,13),p(v-5,3),.15,.29,.009,0x727577);
    const q=p(v,12.66);
    k.tube(q,q,.16,.91,.147,steel);
    k.tube(q,q,.85,.921,.15,glow,k.lights);
  }
  for(const [a,b] of [[3,18],[29,48],[57,77],[95,103]]){
    const ring=p.rect(a,6,b,8.2);
    k.block(ring,.13,.32,0x88878a,k.stone);
    for(let j=a+.55;j<b;j+=1.22)k.tuft(p(j,7.1),.44,.79,.56,0x517543);
    k.bench(p(a,4.86),p(a+3,4.86),.15);
  }
  // Flush paving inlays fan towards the corner doors. Keep a clear gap
  // between the granite spheres on the approach from the zebra crossing.
  for(let j=0;j<9;j++){
    const u=85+j*2.61;
    k.beam(p(u,17.26),p(u-7,8.1),.15,.47,.011,0x8b8580);
    if(j===1||j===2||j===4||j===8)continue;
    const x=p(u,16.79);
    for(let a=0;a<7;a++){
      const h=.19+a*.079,rad=Math.sqrt(Math.max(.02,.11-(h-.395)**2));
      k.tube(x,x,h,h+.081,rad,0x83796b,k.solid,12);
    }
  }
  const model=r.install(k.finish(night,false),night,p(42,-11),49);
  model.buildings=buildings;
  return model;
}
