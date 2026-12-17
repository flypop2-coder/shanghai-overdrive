import {Batch,linear} from './city-geometry.js';
import {DoubleSide,MeshBasicMaterial} from 'three';
import {streetLength,streetAt as pos,streetZ,towerTurn,shopFront,northPortal,avenueWidth,
  concourse as y,rectangle} from './financial-passage.js';
import {pt} from './pujiang-detail.js';
import {panel,downLight,entrance,marker,ivory,ink,slate,pearl,metal,warm} from './passage-kit.js';

const H=4.62,roof=y+H;
const xStation=streetLength-633+towerTurn;
const hallGap=6.48;
function finish(k,batch){
  // Smooth tiling with a broad blue inlay. Ceiling reflections on the
  // polished floor are evaluated in longitudinal and transverse metres.
  const m=new MeshBasicMaterial({side:DoubleSide,vertexColors:true});
  m.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 station; varying vec3 slabPos;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nstation=uv;slabPos=position;');
    s.fragmentShader='varying vec2 station; varying vec3 slabPos;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      vec2 p=station,grid=p/vec2(1.6,.8),fw=clamp(fwidth(grid),.0003,.3);
      float f=abs(p.y+.73*sin(.143*p.x)+.17*cos(p.x*.37));
      float bank=smoothstep(2.91,3.04,f+.42*cos(p.x*.071));
      vec3 blue=mix(vec3(.024,.127,.223),vec3(.088,.287,.423),.5+.5*sin(f*.85+p.x*.031));
      vec3 color=mix(blue,vec3(.55,.502,.43),bank);
      color*=.86+.055*cos(p.x*.71)+.015*cos(p.y*3.3);
      vec2 seam=smoothstep(vec2(.002),.006+fw,min(fract(grid),1.-fract(grid)));
      float breaks=1.-seam.x*seam.y;
      color*=1.-.28*breaks*(1.-smoothstep(.05,.44,length(fw)));
      vec3 V=cameraPosition-slabPos;
      if(V.y>.12){
        vec2 away=vec2(dot(-V.xz,dFdx(slabPos.xz)),dot(-V.xz,dFdy(slabPos.xz)));
        vec2 delta=vec2(dFdx(p.x),dFdy(p.x)),dy=vec2(dFdx(p.y),dFdy(p.y));
        float det=delta.x*dy.y-delta.y*dy.x;
        vec2 dir=vec2(away.x*dy.y-away.y*dy.x,delta.x*away.y-delta.y*away.x)
          *sign(det)/max(.00000001,abs(det));
        vec2 q=p+dir*(4.34/V.y);
        q+=.012*sin(floor(grid*2.37));
        float blur=.062+.73*clamp(length(fwidth(q)),0.,.37);
        float stripe=abs(q.y)-3.09-.84*sin(q.x*.116+sign(q.y)*1.24)-.24*cos(q.x*.244);
        float light=exp(-abs(stripe)/blur)*.72+.12*exp(-abs(stripe));
        light+=.34*exp(-abs(abs(q.y)-6.43)/(.28+blur));
        float spots=distance(vec2(mod(q.x,3.8)-1.9,abs(q.y)-4.94),vec2(0.));
        light+=.52*exp(-spots/(.14+blur));
        float gloss=.43+.39*pow(1.-abs(normalize(V).y),3.);
        color+=gloss*(1.-.6*breaks)*vec3(1.,.91,.72)*light;
      }
      diffuseColor.rgb=color;
    `);
  };
  m.customProgramCacheKey=()=>'huangpu-blue-inlay';
  const floor=batch.mesh(m);floor.name='公共大街 · 蓝色波纹地面';
  floor.userData.walkSurface='paving';
  k.group.add(floor);
  return ()=>m.dispose();
}
const wave=(s,d)=>3.09+.84*Math.sin(s*.116+d*1.24)+.24*Math.cos(s*.244);
function artAisle(k,floor){
  const ticks=[0,streetLength,xStation-hallGap,xStation+hallGap];
  for(let s=1.32;s<streetLength-.1;s+=1.32)ticks.push(s);
  ticks.sort((a,b)=>a-b);
  const tint=linear(0x9fbdc6);
  for(let i=1;i<ticks.length;i++){
    const a=ticks[i-1],b=ticks[i],A=avenueWidth(a),B=avenueWidth(b);
    const quad=(batch,p,q,c)=>{
      const [v,h]=p(a),[w,H]=p(b),[x,z]=q(b),[u,t]=q(a);
      batch.quad(pt(pos(a,v),y+h),pt(pos(b,w),y+H),pt(pos(b,x),y+z),pt(pos(a,u),y+t),linear(c));
    };
    floor.quad(pt(pos(a,-A),y),pt(pos(b,-B),y),pt(pos(b,B),y),pt(pos(a,A),y),
      tint,[[a,-A],[b,-B],[b,B],[a,A]]);
    const ceiling=(s,d)=>[wave(s,d)*d,H];
    quad(k.solid,s=>ceiling(s,-1),s=>ceiling(s,1),0x8c908e);
    for(const d of [-1,1]){
      const edge=(s,v=0,h=0)=>[d*(wave(s,d)+v),H+h];
      quad(k.solid,s=>edge(s),s=>edge(s,.033,-.28),0xd6c8af);
      quad(k.lights,s=>edge(s,.03,-.23),s=>edge(s,.24,-.243),warm);
      quad(k.solid,s=>edge(s,.24,-.236),s=>[d*avenueWidth(s),H-.236],pearl);
      const from=pos(a,wave(a,d)*d),to=pos(b,wave(b,d)*d);
      k.beam(from,to,roof-.34,.051,.08,metal);
      k.beam(pos(b,0),to,roof-.055,.026,.047,slate);
      k.beam(pos(a,0),to,roof-.06,.025,.044,slate);
      if(d===1&&a>=xStation-hallGap-.001&&b<=xStation+hallGap+.001)continue;
      // Recessed dark displays above a wavy kerb and under a coved head.
      const sill=s=>.76+.34*Math.sin(s*.274+d)+.11*Math.sin(s*.838);
      const top=s=>3.54+.211*Math.sin(s*.334);
      const at=(s,v,h)=>[(avenueWidth(s)-v)*d,h];
      quad(k.solid,s=>at(s,.58,0),s=>at(s,.58,.18),0x8e8580);
      quad(k.lights,s=>at(s,.57,.175),s=>at(s,.55,.246),warm);
      quad(k.solid,s=>at(s,.55,.246),s=>at(s,.61,sill(s)),0xd9cdba);
      quad(k.lights,s=>at(s,.61,sill(s)),s=>at(s,.615,sill(s)+.07),warm);
      quad(k.solid,s=>at(s,.615,sill(s)+.07),s=>at(s,.075,sill(s)+.284),0xd6c2a4);
      quad(k.solid,s=>at(s,.075,sill(s)+.284),s=>at(s,.075,top(s)),0x49362d);
      quad(k.solid,s=>at(s,.075,top(s)),s=>at(s,.55,top(s)+.31),ivory);
      quad(k.solid,s=>at(s,.55,top(s)+.31),s=>at(s,.92,H-.219),pearl);
      k.face(k.walls,pos(a,(A-.56)*d),pos(b,(B-.56)*d),y,H,ink);
      if(i%3===1){
        const p=pos(a,(A-.91)*d);
        downLight(k,p,roof-.68,.113);
      }
      if(i%4===2){
        const p=pos(a,(A-2.49)*d);
        k.tube(p,p,roof-.296,roof-.23,.171,ink);
      }
    }
  }
  for(let s=1.9;s<streetLength;s+=3.8){
    if(s<17)continue;
    for(let d of [-4.94,4.94]){
      const p=pos(s,d);
      downLight(k,p,roof-.309,.157);
    }
  }
  for(let s=13;s<streetLength-2;s+=10.4){
    const center=Math.sin(s*.2)*.92;
    const point=(a,r=1)=>pos(s+Math.cos(a)*2.14*r,center+Math.sin(a)*1.11*r);
    const ring=Array.from({length:19},(_,i)=>point(i*2*Math.PI/19));
    k.floor(ring,roof-.417,pearl,k.solid);
    for(let j=0;j<18;j++){
      const p=point(j*2.399,.86*Math.sqrt((j+1)/18));
      k.tube(p,p,roof-.44,roof-.416,.082+.039*Math.sin(j*1.84),j%4===0?warm:0x4d4f4b,j%4===0?k.lights:k.solid);
    }
    for(let d of [-1.33,1.33]){
      const p=pos(s+d,center);
      k.tube(p,p,roof-.42,roof,.021,0x535453);
    }
  }
}
export function publicStreet(k){
  const floor=new Batch();
  // Return the edges of the wave-shaped lining at the three openings.
  for(const x of [northPortal-4.42,northPortal+4.42]){
    const d=Math.sign(northPortal-x);
    panel(k,[x,-1189.6],[x+d*.92,-1189.6],y,H,ivory,false);
  }
  artAisle(k,floor);
  const x=towerTurn,z=streetZ+8,L=x-hallGap,R=x+hallGap;
  const H2=4.36;
  k.floor(rectangle(L,z-.004,R,shopFront),y,0xead7bd);
  k.floor(rectangle(L,z-.004,R,shopFront),y+H2,ivory,k.solid);
  for(let dx of [L,R]){
    const s=dx===L?1:-1;
    panel(k,[dx,z],[dx,shopFront],y,H2,0xcbad94);
    for(let i=0;i<23;i++)k.box([dx,z+1.98*i],y,.103,.052,H2,0xa48369);
    k.face(k.lights,[dx+s*.071,z],[dx+s*.071,shopFront],y+.12,.095,warm);
    k.face(k.lights,[dx+s*.37,z],[dx+s*.37,shopFront],y+H2-.31,.163,warm);
    k.beam([dx+s*.41,z],[dx+s*.41,shopFront],y+H2-.49,.63,.17,pearl);
  }
  for(let i=0;i<12;i++){
    const Z=z+1.43+2.33*i;
    k.beam([L,Z],[R,Z],y+H2-.172,.13,.18,metal);
    for(const dx of [-2,2])downLight(k,[x+dx,Z],y+H2-.244,.121);
  }
  entrance(k,[R,shopFront],[L,shopFront],y,12);
  marker(k,[x+4.77,z+.16],[x-4.77,z+.16],y+3.06,12,.92);
  entrance(k,[633,streetZ-8],[633,streetZ+8],y,14);
  for(const p of [L,R])panel(k,[p,z-.91],[p,z],y,H2,ivory,false);
  marker(k,[x-10.8,streetZ+3.52],[x-10.8,streetZ-3.52],y+2.93,2,.849);
  marker(k,[x+11.8,streetZ-3.52],[x+11.8,streetZ+3.52],y+2.93,14,.849);
  marker(k,[x-11,streetZ-3.52],[x-11,streetZ+3.52],y+2.93,16,.849);
  marker(k,[x+12,streetZ+3.52],[x+12,streetZ-3.52],y+2.93,18,.849);
  marker(k,[577,streetZ-3.31],[577,streetZ+3.31],y+2.92,14,.838);
  marker(k,[577.22,streetZ+3.31],[577.22,streetZ-3.31],y+2.92,2,.838);
  for(const X of [x-11,x+12,577])for(const d of [-2.91,2.91])
    k.tube([X,streetZ+d],[X,streetZ+d],y+3.7,y+H,.027,ink);
  return finish(k,floor);
}
