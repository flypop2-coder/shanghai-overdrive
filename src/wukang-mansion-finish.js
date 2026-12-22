import * as T from 'three';
import { Batch, linear, meshInto } from './city-geometry.js';

// Tangency points and distances use the same metre grid as
// tools/wukang_mansion_model.py. Stations increase to the viewer's right.
// The steel, louvres, stone and shop fit-out use the player's street photos.
const radius=3.675, sweep=9.75399852, start=-2.69684752;
const line=(x,z,u,v)=>(s,y,d=0)=>[x+u*s-v*d,y,z+v*s+u*d];
export function prow(s,y,d=0) {
  const a=start-s/radius;
  return [-5947.53052941+(radius+d)*Math.cos(a),y,2222.95617441+(radius+d)*Math.sin(a)];
}
const fronts=[
  [prow,sweep,3],
  [line(-5945.339942,2225.906929,.802926397,-.596078184),60.878503,15],
  [line(-5943.498069,2205.953127,-.430227820,.902720346),17.083873,4],
  [line(-5932.648747,2184.625926,-.436224496,.899837868),15.23646,3],
  [line(-5918.262223,2160.607806,-.482499332,.875896338),19.766108,5],
];
function randomSequence(seed) {
  return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
}
function paintTexture(w,h,draw) {
  const canvas=document.createElement('canvas');
  canvas.width=w; canvas.height=h;
  draw(canvas.getContext('2d'),w,h);
  const tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=4;
  return tex;
}

// The baked GLB has 4.1 m x 7.3 m brick fields. Author one tile at half
// that pitch; cut joints stay at the same height across lintels and piers.
function oldBrick(){
  const tex=paintTexture(512,936,(ctx,w,h)=>{
    const rnd=randomSequence(1924);
    ctx.fillStyle='#645143';ctx.fillRect(0,0,w,h);
    for(let y=0;y<h;y+=18){
      const offset=(y/18)%2*32;
      for(let i=0;i<8;i++){
        const x=i*64-offset, k=rnd()*25-13, hue=12*rnd()-6;
        const tint=t=>'rgb('+[109+k+t+hue,72+k+t,56+k+t-hue*.42].map(Math.round).join(',')+')';
        const height=15.15+.96*rnd(), width=60.5+1.85*rnd();
        for(const a of x<0?[x,x+w]:[x]){
          ctx.fillStyle=tint(-22);ctx.fillRect(a,y,63,height+1.3);
          ctx.fillStyle=tint(18);ctx.fillRect(a+.7,y+1.95,width+1,height);
          ctx.fillStyle=tint(0);ctx.fillRect(a+1,y+2.96,width,height-1.3);
          for(let c=0;c<9;c++){
            ctx.fillStyle=tint(rnd()*21-11);
            ctx.fillRect(a+1+rnd()*43,y+3+10*rnd(),rnd()*17,1+rnd()*2);
          }
        }
      }
    }
    const image=ctx.getImageData(0,0,w,h),bytes=image.data;
    for(let i=0;i<bytes.length;i+=4) {
      const s=(rnd()+rnd()-1)*14;
      for(let k=0;k<3;k++)bytes[i+k]+=s;
    }
    ctx.putImageData(image,0,0);
  });
  tex.flipY=false;
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(2,2);
  return tex;
}

function balconyIron(){
  // Repeating open scrolls, built around a tall rounded panel. The alpha
  // cutouts between the loops preserve the actual opening from both sides.
  const tex=paintTexture(512,512,(ctx,w,h)=>{
    ctx.strokeStyle='#fff';ctx.lineWidth=8;
    const stroke=(x,y,fn)=>{
      ctx.save();ctx.translate(x,y);ctx.beginPath();fn();ctx.stroke();ctx.restore();
    };
    for(let y of [7,65,447,505]){
      ctx.lineWidth=y===505||y===7?13:9;
      stroke(0,y,()=>{ctx.moveTo(0,0);ctx.lineTo(w,0)});
    }
    for(let k=0;k<4;k++){
      const x=k*128;
      ctx.lineWidth=8;
      stroke(x,0,()=>{ctx.moveTo(0,66);ctx.lineTo(0,446);ctx.roundRect(10,71,108,370,51)});
      ctx.lineWidth=6.2;
      for(const bottom of [false,true])for(const dx of [0,64]){
        stroke(x+dx,bottom?511:1,()=>{
          ctx.scale(1,bottom?-1:1);
          ctx.moveTo(-2,59);ctx.bezierCurveTo(24,59,55,7,67,6);
          ctx.moveTo(2,55);ctx.bezierCurveTo(-8,26,15,5,30,14);
          ctx.bezierCurveTo(45,26,26,41,19,29);
        });
      }
    }
  });
  tex.wrapS=T.RepeatWrapping;
  return tex;
}
function boutique(){
  return paintTexture(512,768,(ctx,w,h)=>{
    const bg=ctx.createLinearGradient(0,0,0,h);
    bg.addColorStop(0,'#36271c');bg.addColorStop(.45,'#e6ad72');bg.addColorStop(1,'#866043');
    ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#ffefd5';ctx.fillRect(0,14,w,83);
    ctx.textAlign='center';ctx.fillStyle='#35291f';
    ctx.font='bold 37px serif';ctx.fillText('武康大楼 · 时装',256,57);
    ctx.font='italic 22px Georgia';ctx.fillText('Wukang Clothing Design Shop',256,83);
    for(const x of [28,124,405]){
      ctx.fillStyle='#604637';ctx.fillRect(x,109,9,h);
      ctx.fillStyle='#fff0bf';ctx.fillRect(x+9,110,5,h);
    }
    ctx.fillStyle='#f7d99a';ctx.fillRect(0,190,w,7);
    const dress=(x,y,s,a,b)=>{
      ctx.save();ctx.translate(x,y);ctx.scale(s,s);
      ctx.fillStyle='#4c3928';ctx.fillRect(-3,225,6,166);
      ctx.fillRect(-50,387,100,6);
      ctx.fillStyle='#dab387';ctx.fillRect(-14,-33,28,52);
      const fabric=ctx.createLinearGradient(-54,30,54,80);
      for(const [k,c] of [[0,a],[.31,b],[.6,a],[.81,b],[1,a]])fabric.addColorStop(k,c);
      ctx.fillStyle=fabric;ctx.beginPath();ctx.moveTo(-13,-16);ctx.lineTo(-53,2);
      ctx.lineTo(-90,87);ctx.lineTo(-62,94);ctx.lineTo(-39,51);
      ctx.quadraticCurveTo(-25,114,-98,284);ctx.quadraticCurveTo(0,300,98,284);
      ctx.quadraticCurveTo(25,114,39,51);ctx.lineTo(62,94);ctx.lineTo(90,87);
      ctx.lineTo(53,2);ctx.lineTo(13,-16);ctx.quadraticCurveTo(0,12,-13,-16);ctx.fill();
      ctx.fillStyle='#5d4230';ctx.fillRect(-43,82,86,6);
      ctx.restore();
    };
    dress(107,314,.9,'#845138','#db995c');dress(328,261,1.09,'#784238','#e19585');
    for(const x of [76,245,401]){
      ctx.fillStyle='#fff6ce';ctx.fillRect(x,122,24,10);
      const light=ctx.createRadialGradient(x,150,2,x,150,140);
      light.addColorStop(0,'#fff7b884');light.addColorStop(1,'#ffe69000');
      ctx.fillStyle=light;ctx.fillRect(0,110,w,h);
    }
    ctx.fillStyle='#563925';ctx.fillRect(0,693,w,75);
    ctx.fillStyle='#ebbd81';ctx.fillRect(0,685,w,10);
  });
}

const iron=linear(0x2c2826), lip=linear(0x966c62), slat=linear(0x744c43), ochre=linear(0x8e705a);
const stone=linear(0x97846b), under=linear(0x54493d), deep=linear(0x422f29);
const railings=linear(0x252323);
function strip(mesh,f,a,b,y,Y,d,color,repeat=1) {
  const count=f===prow?Math.ceil((b-a)/.25):1;
  for(let i=0;i<count;i++){
    const l=a+(b-a)*i/count,r=a+(b-a)*(i+1)/count;
    const u=repeat*i/count,v=repeat*(i+1)/count;
    mesh.quad(f(l,y,d),f(r,y,d),f(r,Y,d),f(l,Y,d),color,[[u,0],[v,0],[v,1],[u,1]]);
  }
}
function box(batch,f,a,b,y,Y,d,D,col) {
  const p=f(a,y,d),q=f(b,y,d),r=f(b,y,D),s=f(a,y,D);
  const P=f(a,Y,d),Q=f(b,Y,d),R=f(b,Y,D),S=f(a,Y,D);
  batch.quad(s,r,R,S,col);batch.quad(p,s,S,P,col);batch.quad(r,q,Q,R,col);
  batch.quad(s,p,q,r,col);batch.quad(P,S,R,Q,col);
}
// The condenser screens are rectangular, tangent to the curved wall. Use
// the same plane for slats and shadow backing to avoid intersecting chords.
function condenser(solid,f,s,y,w) {
  const [x,,z]=f(s,0),[X,,Z]=f(s,0,1),t=line(x,z,Z-z,x-X);
  const a=-w*.5,b=-a,top=y+.61;
  box(solid,t,a,b,y,top,-.038,.495,slat);
  for(const h of [y,top-.037])box(solid,t,a-.012,b+.012,h,h+.037,-.025,.54,lip);
  for(const k of [a,b])box(solid,t,k-.018,k+.018,y,top,.49,.541,lip);
  for(let j=0;j<7;j++){
    const lo=y+.057+j*.074;
    solid.quad(t(a,lo,.54),t(b,lo,.54),t(b,lo+.029,.498),t(a,lo+.029,.498),lip);
    for(const k of [a-.004,b+.004]){
      solid.quad(t(k,lo,.005),t(k,lo,.5),t(k*1.035,lo+.025,.5),t(k*1.035,lo+.025,.005),lip);
    }
  }
}
function balcony(solid,lace,f,a,b,y,d,returnRail){
  strip(lace,f,a,b,y,y+.875,d,railings,Math.round((b-a)*1.17));
  const n= Math.max(1,Math.round((b-a)/1.17));
  for(let i=0;i<=n;i++) {
    const x=a+(b-a)*i/n;
    box(solid,f,x-.014,x+.014,y,y+.87,d-.015,d+.012,railings);
    if(returnRail && (i===0||i===n)) {
      box(solid,f,x-.02,x+.02,y+.84,y+.88,.01,d+.016,iron);
      for(let j=0;j<5;j++)box(solid,f,x-.012,x+.012,y,y+.84,j*d/5,j*d/5+.024,iron);
    }
  }
  const pieces=f===prow?8:1;
  for(let i=0;i<pieces;i++)box(solid,f,a+(b-a)*i/pieces,a+(b-a)*(i+1)/pieces,y+.858,y+.888,d-.025,d+.025,railings);
}
function volute(solid,f,x,y,depth) {
  // Scrolled cheeks on the existing stone brackets, with a darker recessed spiral.
  for(let j=0;j<28;j++){
    const p=(i,k)=>{const a=i*.335,r=.115-i*.00365+k;return f(x+Math.sin(a)*r,y+Math.cos(a)*r,depth+k*.4)};
    solid.quad(p(j,0),p(j+1,0),p(j+1,.017),p(j,.017),under);
  }
  for(let k=-1;k<=1;k++){
    const a=x+k*.052;
    solid.quad(f(a-.022,y-.04,depth-.028),f(a+.021,y-.04,depth-.028),f(a+.032,y-.32,depth-.185),f(a-.022,y-.32,depth-.185),stone);
  }
}
function bowWindows(solid,panes,rooms) {
  const rnd=randomSequence(409);
  const floors=[[4.19,5.89],[7.05,9.46],[10.51,13.21],[13.87,16.57],[17.23,19.93],[20.59,23.29],[23.98,26.69]];
  const pitch=sweep/3;
  for(const [floor,[lo,hi]] of floors.entries())for(let j=0;j<3;j++){
    const center=(j+.5)*pitch, middle=j===1;
    const y=lo+(middle||floor<2||floor===6?0:.54);
    const w=Math.min([2.02,2.12,2.04,2.04,2.04,2.04,2.13][floor],pitch*(floor===0?.57:floor===6?.62:.60));
    const a=center-w/2,b=center+w/2;
    const step=(b-a)/8, band=(hi-y)/7;
    // The grid is set back inside the existing 18 cm reveal. Vary tint by
    // pane without changing the steel bars when the room lights come on.
    const lit=middle && [1,2,3,5].includes(floor)||!middle && floor===4 && j===0;
    const warm=middle && floor>0 && floor<4;
    const mat=warm?[.636,.509,.331]:middle?[.327,.329,.285]:[.25,.278,.275];
    for(let i=0;i<8;i++){
      const x=a+step*i,shade=.76+rnd()*.22;
      for(let k=0;k<7;k++){
        const reflection=shade*(.74+k*.055+.08*rnd())*(k===6?.83:1);
        const c=mat.map(v=>v*reflection);
        const left=x+(k<2?.005:0);
        strip(lit?rooms:panes,prow,left,x+step+.001,y+k*band,y+(k+1)*band,-.142,c);
      }
    }
    for(let k=0;k<=8;k++){
      const x=a+k*step,t=k%2?.009:.022;
      box(solid,prow,x-t,x+t,y,hi,-.146,-.104,iron);
    }
    for(let k=0;k<=7;k++) {
      const v=y+k*band,t=[0,5,7].includes(k)?.022:.009;
      strip(solid,prow,a,b,v-t,v+t,-.096,iron);
    }
    if(middle && floor>=2&&floor<=5){
      for(const x of [center-1.13,center+1.13])volute(solid,prow,x,y-.43,.50);
    }
  }
}
function balconyGarden(batch) {
  const random=randomSequence(85);
  const leaf=[0x30442a,0x546138,0x48532e,0x263928].map(linear);
  const flowers=[0xf5dec8,0xd28495,0xad5365,0xe5a1a7].map(linear);
  for(const [y,width,d,count,s] of [
    [17.94,2.19,.915,91,sweep/2],[21.48,2.32,.813,92,sweep/2],
    [8.15,.27,.22,12,3.83],[8.15,.27,.22,12,5.91]]){
    const p=(u,v,z)=>prow(s+u,y+v,d+z);
    const half=width/2, hanging=width<1;
    const pot=linear(hanging?0x984b35:0x8d8672);
    for(let j=0;j<8;j++){
      const a=width*(j/8-.5),b=a+width/8;
      box(batch,p,a,b,-.175,-.038,-.156,.01,pot);
      box(batch,p,a,b,-.066,-.032,-.16,.023,stone);
    }
    for(let j=0;j<count;j++){
      const a=(random()-.5)*width,h=random()*.106,dz=random()*.2-.087;
      const k=j%2?1:-1;
      const v=hanging?h+.052:h;
      const x=Math.min(a+.123*k,half+.04);
      batch.tri(p(a,-.031,dz),p(a-.028,.037,dz+.027),p(x,v+.069,dz+.081),leaf[j%4]);
      if(j%3===0)batch.tri(p(a,v,dz),p(a-.019,-.018,.049),p(a+.085*k,-.14-random()*.23,.091),leaf[j%4]);
      if(j%4===1)continue;
      const r=.022+random()*.032,b=v+.092;
      const c=flowers[y<19?1+j%3:j%4];
      for(let i=0;i<4;i++){
        const petal=t=>p(a+r*Math.cos(t*pi2/4),b+r*Math.sin(t*pi2/4),dz+.046);
        batch.tri(p(a,b,dz+.079),petal(i),petal(i+1),c);
      }
    }
  }
}
const pi2=2*Math.PI;
function details(solid,lace,panes,rooms,displays) {
  for(const [f,length,n] of fronts){
    const pitch=length/n;
    for(let j=0;j<n;j++) {
      const a=j*pitch,b=a+pitch,s=a+pitch/2;
      // No screen on the free arris of a light well. Both sides of the
      // central French doors have a separate, set-back louvred cover.
      if(f===prow?j!==2:j<n-1||f===fronts[1][0]){
        for(const y of [7.87,10.51,13.87,17.23,20.59])
          condenser(solid,f,b-(f===prow?0:.09),y,f===prow?1.015:.94);
      }
      if(f===prow&&j===1||f===fronts[1][0]&&[1,7,13].includes(j)){
        for(let k=0;k<4;k++){
          const y=10.40+3.36*k,half=Math.min(1.34,pitch*.4)-.055;
          balcony(solid,lace,f,s-half,s+half,y+.045,.758,true);
          strip(solid,f,s-half-.085,s+half+.085,y-.023,y+.008,.84,stone);
        }
      }
      balcony(solid,lace,f,a,b,23.96,.91,false);
      if(f===prow){
        for(const x of [a+.22,b-.22]){
          volute(solid,f,x,6.31,.451);
          volute(solid,f,x,23.46,.624);
        }
        for(let k=0;k<3;k++){
          const x=s+(k-1)*.076;
          solid.quad(f(x-.023,3.29,.201),f(x+.023,3.29,.201),f(s+(x-s)*1.5+.04,3.74,.207),f(s+(x-s)*1.5-.04,3.74,.207),stone);
        }
        // Sand-coloured reveals and illuminated shop glazing are behind
        // the arches. Keep the pavement between the piers and shops clear.
        strip(displays,f,a+.08,b-.08,.22,2.92,-2.155,[1,1,1]);
        for(const x of [a+.07,b-.07])box(solid,f,x-.035,x+.035,.19,3.1,-2.224,-2.116,iron);
        box(solid,f,a,b,2.93,3.03,-2.2,-2.09,iron);
      }
    }
  }
  for(const x of [3.6,6.11]){
    box(solid,prow,x-.018,x+.018,6.9,23.6,0,.052,ochre);
    for(let i=0;i<5;i++){
      const y=8.18+i*3.31;
      strip(solid,prow,x-.03,x+.03,y,y+.046,.057,deep);
    }
  }
  for(const x of [3.12,6.63]){
    box(solid,prow,x-.038,x+.038,.13,6.73,.05,.143,under);
    for(const y of [.4,1.85,3.65,5.82])box(solid,prow,x-.064,x+.064,y,y+.06,.035,.156,iron);
  }
  // Close the end of the covered path at the solid west return. The old
  // shop wall stopped short of the pier, leaving a view beneath the building.
  solid.quad(prow(.012,0,-.46),prow(.012,0,-2.42),prow(.012,3.61,-2.42),prow(.012,3.61,-.46),stone);
  for(let k=0;k<7;k++){
    const a=k*.46,b=a+.455;
    solid.quad(prow(.024,a,-.6),prow(.024,a,-2.25),prow(.024,b,-2.25),prow(.024,b,-.6),ochre);
  }
  bowWindows(solid,panes,rooms);
  balconyGarden(solid);
}

export function finishWukangMansion(entry,group,night) {
  if(entry.id!=='hengfu-wukang-mansion')return;
  const batch=new Batch(),lace=new Batch(),panes=new Batch(),rooms=new Batch(),display=new Batch();
  const owned=[], textures=[], geometry=[];
  const layer=new T.Group();
  layer.name='武康大楼 · 圆弧钢窗、花铁阳台与临街橱窗';
  layer.position.set(-entry.position[0],0,-entry.position[2]);
  const brick=oldBrick();
  textures.push(brick);
  const colors=new Map([
    ['水刷石',0xb9a68e],['清水红砖',0xf9ece0],['石线脚',0x908673],
    ['灰缝',0x514235],['檐下石雕',0x6b5f4c],['窗上砖楣',0x7c4938],['砖楣勾缝',0x513b30]
  ]);
  group.traverse(obj=>{
    if(!obj.isMesh)return;
    const name=obj.material?.name;
    if(['锻铁','百叶边框','百叶背板','百叶折片','转角门廊券窗及金属门牌'].includes(name)){
      obj.visible=false;
    } else if(colors.has(name)){
      const mat=obj.material=obj.material.clone();
      owned.push(mat);
      mat.color.setHex(colors.get(name));
      if(name==='清水红砖'){
        mat.map=brick;
        mat.bumpMap=brick;mat.bumpScale=.009;
      }
    }
  });
  details(batch,lace,panes,rooms,display);
  function add(data,type,props) {
    const material=new type({side:T.DoubleSide,vertexColors:true,...props});
    const mesh=meshInto(layer,data,material);
    mesh.castShadow=mesh.receiveShadow=true;
    if(material.map)textures.push(material.map);
    owned.push(material);geometry.push(mesh.geometry);
    return material;
  }
  add(batch,T.MeshLambertMaterial,{});
  add(lace,T.MeshLambertMaterial,{map:balconyIron(),alphaTest:.38});
  const pane=add(panes,T.MeshStandardMaterial,{roughness:.29,metalness:.13,color:0xe3e3df});
  const room=add(rooms,T.MeshStandardMaterial,{roughness:.34,metalness:.09,emissive:0xffc486});
  // Vertical curtain folds and the top reveal sit behind the physical
  // glazing bars. Filter the folds as they recede below a screen pixel.
  for(const mat of [pane,room]){
    mat.customProgramCacheKey=()=>'normandie-casements';
    mat.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 casement;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\ncasement=vec3(position.x+5947.53,position.y,position.z-2222.96);');
      shader.fragmentShader='varying vec3 casement;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        float azimuth=atan(casement.z,-casement.x);
        float phase=azimuth*105.+.17*casement.y;
        float folds=1.-smoothstep(.4,3.1,fwidth(phase));
        float shade=.935+folds*(.064*sin(phase)+.018*cos(phase*2.));
        float shadeTop=mod(casement.y-10.42,3.36);
        shade*=1.-.177*smoothstep(2.12,2.8,shadeTop);
        diffuseColor.rgb*=shade;
        totalEmissiveRadiance*=shade;
      `);
    };
  }
  const shop=add(display,T.MeshStandardMaterial,{map:boutique(),roughness:.39,metalness:.12,emissive:0xffdaa5});
  shop.emissiveMap=shop.map;
  group.add(layer);
  function setNight(dark){
    room.emissiveIntensity=dark?.34:.067;
    shop.emissiveIntensity=dark?1.21:.91;
    pane.envMapIntensity=room.envMapIntensity=dark?.23:.73;
  }
  setNight(night);
  return {setNight,dispose(){
    for(const resource of [...geometry,...owned,...textures])resource.dispose();
  }};
}
