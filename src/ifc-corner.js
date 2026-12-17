import {frame,edges,len,mix} from './pujiang-detail.js';
import {ifcPlot,cornerBlocks,oldLawn} from './ifc-precinct.js';
import {loop,slate,steel} from './plaza-details.js';

// Three separate mapped volumes behind the street planting. The east and
// west roof slabs are light in the city imagery, with dark green setbacks.
// The window bays, parapets and colours below are visual approximations.
function streetBlocks({k,walls}){
  for(const [i,{ring,height:H}] of cornerBlocks.entries()){
    const rows=i===2?4:6,pitch=(H-.84)/rows,body=[0xc3bbab,0xdbd4c5,0x8f9492][i];
    walls.push({ring,height:H});
    k.block(ring,-.13,H-.29,body,k.stone);
    loop(k,ring,H-.42,.24,.39,0xe0d9c9);
    k.floor(ring,H-.402,i===2?0x60696a:0x536662,k.solid);
    edges(ring,(a,b)=>{
      const f=frame(a,b),L=f.lengthM,n=Math.max(1,Math.round(L/4.41));
      // All three polygons wind with the outside on the same side.
      k.beam(f(0,.074),f(L,.074),.05,.37,.65,slate);
      for(let floor=0;floor<rows;floor++){
        const Y=.15+floor*pitch;
        k.beam(f(0,.072),f(L,.072),Y+pitch-.28,.24,.19,0xcac5b8);
        if(L<2.4)continue;
        const tone=[0x456067,0x365660,0x42545a,0x4d6463,0x345468];
        k.face(k.glass,f(.51,.105),f(L-.51,.105),Y+.86,pitch-1.32,tone[(i+floor)%tone.length],3.5);
        k.beam(f(.44,.127),f(L-.44,.127),Y+.78,.19,.114,steel);
        for(let j=1;j<n;j++){
          const s=j*L/n;
          k.beam(f(s-.34,.12),f(s+.34,.12),Y+.65,.105,pitch-.87,body);
        }
      }
      if(L>6){
        for(let s=.68;s<L-.42;s+=1.21)k.beam(f(s,.137),f(s+.055,.137),.81,.043,H-1.49,steel);
      }
    });
    const axis=[[[58.45,-1258.04],[90.07,-1285.71]],[[110.26,-1279.03],[153.2,-1267.86]],
      [[152.84,-1298.53],[150.41,-1276.53]]][i];
    const f=frame(...axis),L=f.lengthM,w=[11.04,4.52,4][i];
    const top=[f(2,-w*.49),f(L-1,-w*.49),f(L-1,w*.49),f(2,w*.49)];
    k.block(top,H-.42,.426,i===2?0x4d5456:0xe1dbd0);
    for(let s=3;s<L-1;s+=3.08)k.beam(f(s,-w*.48),f(s,w*.48),H,.052,.02,0x8c9691);
  }
}
function fringe({k,plants},line){
  for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i],n=Math.ceil(len(a,b)/1.63);
    k.beam(a,b,.08,.56,.45,0xb1ab9c);
    k.beam(a,b,.55,.17,1.21,0x697e69);
    k.beam(a,b,1.72,.29,.08,steel);
    for(let j=0;j<n;j++){
      const p=mix(a,b,j/n);
      k.box(p,.07,.31,.31,1.83,0xbfc0b7);
      plants.leaf(p,.92,1.16,.98,j%3?0x355827:0x4c662c);
    }
  }
}
export function gardenCorner(ctx){
  const {k,plants}=ctx;
  const court=[[36.82,-1292.74],[157.77,-1296.89],[168.12,-1249.49],[165.03,-1182.87],
    [135.68,-1166.12],[101.2,-1166.61],[76.2,-1195.66],[49.7,-1246.57]];
  k.floor(court,.089,0xb7b8ab);
  k.floor([[132.14,-1227.96],[173.62,-1245.57],[178.6,-1195.36],[133.94,-1179.12]],.0945,0xbab8ae);
  streetBlocks(ctx);
  const lane=ifcPlot[964446776].with(0,[65.03,-1204.64]);
  k.ribbon(lane,4.93,.103,0xd6cdbb);
  k.ribbon(lane,4.29,.123,0xb4ac9c);
  k.block(oldLawn,.095,.147,0x50733d,k.foliage);
  loop(k,oldLawn,.136,.24,.15,0xbdbab0);
  for(const p of [[96,-1225],[109,-1231],[122,-1234],[109,-1242],[119,-1219]]){
    // Low rounded crowns only in the visible open portion of the court.
    k.tube(p,p,.21,2.52,.128,0x5a4a39);
    plants.leaf(p,3.64,2.42,1.92,0x48682e);
    plants.leaf([p[0]-1.55,p[1]+.62],3.08,1.96,1.78,0x3e612f);
  }
  for(const line of [
    [[40.42,-1266.21],[50.8,-1240.32],[65.76,-1208.17]],
    [[70.42,-1199.24],[91.9,-1173.74],[104.54,-1164.07],[116.62,-1159.31],
      [130.88,-1167.42],[153.14,-1180.97],[161.49,-1189.34]],
    [[165.16,-1291.29],[166.44,-1266.21],[165.61,-1248.3],[163.04,-1226.43],[163.16,-1197.28]]
  ])fringe(ctx,line);
  for(const bed of [
    [[93,-1274],[101,-1291],[141,-1281],[149,-1275],[130,-1276]],
    [[38,-1283],[44,-1289],[58,-1284],[55,-1264],[50,-1247],[43,-1259]],
    [[149,-1244],[162,-1236],[161,-1213],[145,-1205],[136,-1213],[137,-1231]],
    [[79,-1192],[84,-1206],[111,-1199],[128,-1184],[120,-1167],[105,-1171]],
  ]){
    k.floor(bed,.197,0x617944,k.solid);
    edges(bed,(a,b)=>{
      const n=Math.ceil(len(a,b)/1.48);
      for(let j=0;j<n;j++)plants.leaf(mix(a,b,j/n),.56,.91,.61,j%2?0x426231:0x547535);
    });
  }
}
