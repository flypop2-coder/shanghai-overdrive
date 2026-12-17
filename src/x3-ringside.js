import {frame,pt,edges} from './pujiang-detail.js';
import {linear} from './city-geometry.js';
import {busBoard} from './plaza-street.js';
import {roadName} from './lujiazui-footway.js';
import {southPlatforms} from './x3-site.js';
import {paving,x3Ground,gradeRibbon} from './x3-paving.js';
import {westStopLand,cornerGarden,southSide,towerSide,southDrive,southFootpaths,cornerAprons} from './x3-walks.js';

// Stops on either side of the ring road have independent heights, spacing
// and passenger faces. The timetable and waiting bench leave a continuous
// path on the landward side of each platform.
function stopArea(k,stop,i){
  const {at:f}=stop,base=x3Ground(...f(0,0));
  const h=base+(i===4?.074:.117);
  const slab=f.rect(-6.11,-.8,6.9,.82);
  edges(slab,(a,b)=>k.face(k.solid,a,b,base-.12,h-base+.121,0x918f85));
  busBoard(k,stop,16+2*i,1,h-.169);
  k.face(k.walls,f(-.75,0),f(.75,0),base,3.01,0x303033);
  k.face(k.walls,f(1.94,-.2),f(4.43,-.2),base,.78,0x303033);
  for(let s=-5.87;s<6.6;s+=1.18){
    k.beam(f(s,.51),f(s+1.12,.51),h+.006,.18,.02,0xd4af6c);
    for(let j=0;j<3;j++)k.beam(f(s+.047,.465+j*.05),f(s+1.076,.465+j*.05),h+.026,.019,.008,0xeac98b);
  }
}
function towerKerb(k){
  // Keep a flush crossing both at the public drive and at Yincheng.
  const line=towerSide.slice(7,16);
  for(let i=1;i<line.length;i++){
    const row=frame(line[i-1],line[i]),l=row.lengthM;
    for(let t=0;t<l;t+=1.16){
      const end=Math.min(l,t+1.137);
      if(Math.abs(row(t+.57)[0]-455.15)<3.54)continue;
      const vertex=(s,d,y)=>{const p=row(s,d);return pt(p,x3Ground(...p)+y);};
      const strip=(a,b,y,v,col)=>k.solid.quad(vertex(t,a,y),vertex(end,a,y),vertex(end,b,v),vertex(t,b,v),linear(col));
      strip(0,0,-.129,.096,0x777773);
      strip(0,-.292,.096,.096,0xcccabf);
      strip(-.292,-1.37,.096,.009,0xb9b5a8);
    }
  }
}
export function ringFrontage({k}){
  for(const ring of [westStopLand,cornerGarden,...southSide,towerSide])paving(k,ring,0xbdbbb4);
  for(const ring of cornerAprons)paving(k,ring,0xbebbb1,(x,z)=>x3Ground(x,z)-.021);
  towerKerb(k);
  const h=.044;
  for(const [i,path]of southFootpaths.entries()){
    const y=h+i*.005;
    gradeRibbon(k,path,i===0?3.19:2.77,y,0xc9c6bc);
    gradeRibbon(k,path,.124,y+.006,0x999a93);
  }
  // Keep the short service road on its own slope. Its junction with the
  // pedestrian loop is paved, with a dropped kerb at the ring road.
  gradeRibbon(k,southDrive,5.86,.087,0xb5afa2);
  gradeRibbon(k,southDrive,5.34,.097,0x676966);
  const f=frame(southDrive[0],southDrive.at(-1));
  for(let d=-2.01;d<2.41;d+=.76)
    gradeRibbon(k,[f(3.49,d),f(6.34,d)],.372,.107,0xd4d4ce);
  southPlatforms.forEach((s,i)=>stopArea(k,s,i));
  // City road-name panels, placed clear of the tactile path, sight lines
  // and zebra landings. Positions are fitted to the model kerbs.
  for(const [p,q,label] of [
    [[137.19,-1140.96],[141.03,-1143.69],10],
    [[291.97,-1171.43],[296.58,-1170.8],10],
    [[319.77,-975.28],[324.61,-975.73],12],
    [[274.44,-959.16],[279.37,-959.51],12],
    [[395.34,-968.84],[400.22,-969.27],12],
    [[338.72,-996.72],[339.16,-992.36],14],
    [[320.28,-1140.13],[321.01,-1135.51],14],
    [[378.16,-972.12],[378.71,-967.92],14],
  ])roadName(k,p,q,label,Math.min(x3Ground(...p),x3Ground(...q))-.14);
}
