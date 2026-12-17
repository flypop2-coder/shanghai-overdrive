import {linear} from './city-geometry.js';
import {frame,len,mix,pt} from './pujiang-detail.js';
import {steel,ink,slate,silver,white,loop,bollards} from './plaza-details.js';

// The three buildings share a single draw call for their main elevations.
// The U bands identify three physical module families. The glass normals in
// the Taiping band come from its actual alternating, slightly tilted panels.
export const x3Glass={
  name:'陆家嘴南侧 · 三座塔楼的分层玻璃',
  entrances:[[189,-1153,16],[185,-1094,12],[220,-1168,10],[152,-1145,10],
    [304,-1127,13],[273,-1096,14],[290,-990,21],[288,-1046,15],[233,-1089,13]],
  fragment:`
    vec2 cell=fract(moduleUV),edge=min(cell,1.-cell);
    vec2 aa=clamp(fwidth(moduleUV),.0001,.23);
    float tp=step(256.,moduleUV.x)*(1.-step(512.,moduleUV.x));
    float ofc=step(512.,moduleUV.x);
    float bea=1.-tp-ofc;
    float seed=fract(sin(dot(floor(moduleUV*vec2(.33333,1.)),vec2(7.13,23.07)))*4231.315);
    float shutter=fract(sin(dot(floor(moduleUV),vec2(31.9,9.77)))*8754.15);
    float rim=smoothstep(.013,.033+aa.x*.53,edge.x)*smoothstep(.008,.022+aa.y*.5,edge.y);
    float glass=smoothstep(.08,.105+aa.y*.6,cell.y)*(1.-smoothstep(.8-.066*ofc,.835+aa.y*.51,cell.y))*rim;
    float band=smoothstep(.877,.889+aa.y*.4,cell.y)*(1.-smoothstep(.927,.949+aa.y*.4,cell.y));
    vec3 exterior=inverseTransformDirection(normal,viewMatrix);
    vec3 eye=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
    vec3 pos=cameraPosition-eye*length(vViewPosition);
    vec3 bounce=reflect(-eye,exterior);
    bounce.xz+=vec2(shutter-.5,seed-.5)*.008;
    float dist=length(vViewPosition);
    float fade=1.-smoothstep(360.,670.,dist);
    float fresnel=pow(1.-clamp(abs(dot(eye,exterior)),0.,1.),3.);
    // Analytic reflections of the nearest silhouettes. Never read the
    // scene depth or render another camera for each individual glass unit.
    vec3 horizon=mix(vec3(.075,.105,.14),vec3(.4,.59,.75),smoothstep(-.12,.19,bounce.y));
    horizon=mix(horizon,vec3(.064,.248,.51),smoothstep(.21,.88,bounce.y));
    if(fade>.005){
      float nearest=1200.;
      vec3 inv=sign(bounce+.000001)/max(abs(bounce),vec3(.0001));
      for(int j=0;j<5;j++){
        vec3 c=j==0?vec3(503.,309.,-1064.):j==1?vec3(171.,130.,-1460.):
               j==2?vec3(276.,104.,-1122.):j==3?vec3(168.,90.,-1122.):vec3(291.,99.,-1016.);
        vec3 h=j==0?vec3(46.,309.,46.):j==1?vec3(26.,130.,25.):
               j==2?vec3(24.,104.,24.):j==3?vec3(20.,90.,19.):vec3(28.,99.,28.);
        vec3 t=(c-pos)*inv,offset=h*abs(inv),lo=t-offset,hi=t+offset;
        float nearD=max(lo.x,max(lo.y,lo.z));
        if(nearD>6. && nearD<nearest && nearD<min(hi.x,min(hi.y,hi.z))){
          nearest=nearD;
          vec3 hit=pos+nearD*bounce;
          float ribs=step(.06,fract((hit.x+hit.z)*.57));
          float floorLine=step(.162,fract(hit.y*.235));
          horizon=vec3(.043,.078,.111)*(.81+.81*ribs*floorLine+.62*step(lo.x,lo.z));
        }
      }
    }
    float nearMix=fade*(1.-evening);
    float silver=clamp(band*(.18+.71*ofc)+(.18+.23*ofc)*(1.-rim),0.,1.);
    diffuseColor.rgb=mix(diffuseColor.rgb*(.54+.21*seed+.08*shutter),
             vec3(.39,.46,.5),silver);
    diffuseColor.rgb*=mix(.67+ofc*.34,1.,glass)*(1.-.55*nearMix*glass);
    float blinds=step(.78,shutter)*(1.-smoothstep(.44,.46,cell.y));
    totalEmissiveRadiance+=horizon*(.29+.17*fresnel+.043*seed)*nearMix*mix(.3,1.,glass);
    vec3 bulb=mix(vec3(.94,.68,.375),vec3(.58,.72,.91),step(.56,shutter));
    float group=step(.64+.044*tp-.064*bea,seed);
    float ceilLight=group*smoothstep(.684,.709+aa.y,cell.y);
    float intensity=glass*(.51-.28*blinds)*group+.24*ceilLight*glass;
    totalEmissiveRadiance+=evening*(bulb*intensity+vec3(.011,.022,.04)+silver*vec3(.13,.141,.146));
  `
};
export function glassWall(r,f,a,b,y,Y,n,floors,tint,u=0,v=0,d=0){
  r.office.quad(pt(f(a,d),y),pt(f(b,d),y),pt(f(b,d),Y),pt(f(a,d),Y),linear(tint),
    [[u,v],[u+n,v],[u+n,v+floors],[u,v+floors]]);
}
export function insideScale(ring,t){
  const center=ring.reduce((a,q)=>[a[0]+q[0]/ring.length,a[1]+q[1]/ring.length],[0,0]);
  return ring.map(p=>mix(center,p,t));
}
export function serviceRoof(k,ring,y,maxHeight,count=6){
  const edge=insideScale(ring,.87);
  k.floor(ring,y,0x767f80,k.solid);
  loop(k,ring,y,.26,.65,0x9ca6a8);
  loop(k,edge,y+.021,.134,.161,slate);
  const strip=insideScale(ring,.56);
  k.block(strip,y,maxHeight,0x879292);
  loop(k,strip,y+maxHeight,.21,.34,0xbabfbf);
  const f=frame(strip[0],strip[1]),n=Math.min(count,Math.floor(f.lengthM/2.72));
  for(let i=0;i<n;i++){
    const p=mix(strip[0],strip[1],(i+.5)/n),q=mix(strip.at(-1),strip[2],(i+.5)/n),v=frame(p,q);
    k.beam(v(.69),v(4.53),y+maxHeight,2.17,.79,0xa7b3b6);
    for(let j=0;j<2;j++){
      const a=v(1.66+j*1.94);
      k.tube(a,a,y+maxHeight+.78,y+maxHeight+.891,.805,slate,k.solid,10);
      k.tube(a,a,y+maxHeight+.88,y+maxHeight+.96,.235,steel,k.solid,8);
    }
  }
}
export function canopyGrid({k,r},f,a,b,depth,top,light){
  const rim=[f(a,.02),f(b,.02),f(b,depth),f(a,depth)];
  k.floor(rim,top,0x9cc6c6,r.panes);
  loop(k,rim,top-.128,.19,.24,0x8e9b9d);
  const n=Math.ceil((b-a)/1.57);
  for(let i=0;i<=n;i++){
    const s=a+(b-a)*i/n;
    k.beam(f(s,0),f(s,depth),top-.174,.077,.198,steel);
    if(i%2===0)k.tube(f(s,.02),f(s,depth-.42),top+3.35,top+.07,.045,silver);
    if(light&&i<n){
      const p=f(s+(b-a)/n*.5,depth-.52);
      k.tube(p,p,top-.25,top-.164,.122,0xffe5b8,k.lights,9);
    }
  }
  for(let v=1.26;v<depth-.27;v+=1.26)k.beam(f(a,v),f(b,v),top-.09,.08,.124,white);
}
export function lobby({k,r,plants},f,width,top,base=.15,trim=steel){
  const u=width/2;
  k.face(r.wood,f(-u,.13),f(u,.13),base,top-base,0x836447);
  const bays=Math.max(6,Math.round(width/1.58));
  const pitch=width/bays;
  for(let n=0;n<bays;n++){
    const l=-u+pitch*n,h=l+pitch;
    const door=Math.abs(l+pitch*.5)<3;
    k.face(k.glass,f(l,.19),f(h,.19),base,top-base,door?0x4f6b70:0x425a62);
    if(!door)k.face(r.wood,f(l+.078,.223),f(h-.078,.223),base+.34,3.61,0x815f3f);
    k.beam(f(l,.248),f(l+.069,.248),base,.157,top-base,trim);
    for(const y of [base+.14,3.34,5.23,7.49,9.76,12.11]){
      if(y+.31>top)continue;
      k.beam(f(l,.246),f(h,.246),y,.138,.092,trim);
    }
    k.face(k.lights,f(l+.16,.269),f(h-.16,.269),top-.75,.11,0xffdfa2);
    if(door){
      for(let j of [.135,pitch-.135]){
        const p=f(l+j,.46);
        k.tube(p,p,base+.77,base+2.12,.032,steel);
        for(const y of [1,2.05])k.tube(f(l+j,.24),p,base+y,base+y,.028,silver);
      }
      k.face(k.lights,f(l+.06,.21),f(h-.06,.21),base+2.87,.068,0xffd491);
    }
  }
  k.beam(f(u,.248),f(u+.08,.248),base,.14,top-base,trim);
  r.screen(f(-u,.33),f(u,.33),base,top-base,bays);
  for(const side of [-1,1]){
    const p=f(side*(u+1.21),1.37);
    k.tube(p,p,base,base+.81,.48,ink,k.solid,12);
    plants.leaf(p,base+1.19,.638,.75,0x496333);
  }
}
export function centered(a,b,along=len(a,b)/2){
  const f=frame(a,b);
  return (u,d=0)=>f(u+along,d);
}
export function guardRow(k,f,lo,hi,d,count){
  bollards(k,f(lo,d),f(hi,d),count);
}
