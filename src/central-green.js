import {koi} from './green-koi.js';
import * as T from 'three';
import {Batch,linear} from './city-geometry.js';
import {circle,edges,frame,len,mix,pt} from './pujiang-detail.js';
import {planting} from './river-planting.js';
import {green} from './park-sites.js';
import {gardenSculptures} from './green-sculptures.js';

const ivory=0xf4f1e7,steel=0xa6afb1,walnut=0x502d20;
const {lake,structures,paths,plazas}=green;

// A tensioned surface over the mapped forecourt. Keep the southern gate and
// the north-south path through the pavilion open below the fabric.
function conch(k,buildings){
  const rim=structures[166544770],summit=[488.8,-1615.8],tip=[495.3,-1622.6];
  const peaks=[13,8,6,5,5,6,12,7,6,5,5,6,7,9,12,16,22,15,11,8,8,6,5,5,5,6,13];
  const fabric=new Batch();
  // Split the irregular roof into individually tensioned radial gores.
  edges(rim,(a,b,i)=>{
    const h=peaks[i],H=peaks[(i+1)%rim.length];
    const cut=(u,v)=>{
      const p=mix(summit,mix(a,b,u),v);
      const y=19.8*(1-v)+v*(h+(H-h)*u)-Math.sin(Math.PI*v)*(3.4+.15*Math.abs(h-H))
        -Math.sin(u*Math.PI)*v*(.04*len(a,b)+.22);
      return pt(p,y);
    };
    const tube=(p,q,r,c)=>k.tube([p[0],p[2]],[q[0],q[2]],p[1],q[1],r,c);
    const n=Math.ceil(len(a,b)/2.3)+1;
    for(let j=0;j<8;j++){
      const v=j/8,V=v+.125;
      tube(cut(0,v),cut(0,V),.063,steel);
      for(let l=0;l<n;l++){
        const u=l/n,U=(l+1)/n;
        const P=cut(u,v),Q=cut(U,v),R=cut(U,V),S=cut(u,V);
        if(j===7)tube(S,R,.098,0xd1d8d9);
        const col=linear(i%2?0xfdfdf9:0xeff2ee);
        if(j)fabric.tri(P,Q,R,col);
        fabric.tri(P,R,S,col);
      }
    }
    if([0,3,6,10,14,16,18,22].includes(i)){
      const foot=mix(a,summit,.037);
      k.tube(foot,a,.15,h,.157,steel,k.solid,10);
      k.tube(a,tip,h,28,.042,0xacb5ba);
      k.block(circle(foot,.35,10),.12,.45,0x85898a);
      buildings.push({ring:circle(foot,.2,6),height:h,base:0});
    }
  });
  const base=[490,-1614.4];
  k.tube(base,tip,.13,28,.26,0xd6d9d7,k.solid,12);
  k.tube(tip,summit,28,19.8,.16,steel);
  k.tube(tip,tip,28,28.15,.18,0xff8862,k.lights);
  buildings.push({ring:circle(base,.3,8),height:20,base:0});
  k.floor(rim,.134,0xd5c9b8);
  const kiosk=structures[167049144];
  k.block(kiosk,.1,3.65,0x94a1a2,k.stone);
  edges(kiosk,(a,b,i)=>{
    if(i%3===1)return;
    k.face(k.glass,mix(a,summit,-.002),mix(b,summit,-.002),1.03,1.86,0x253e43);
  });
  k.block(circle([469.27,-1607.56],3.42,24),3.69,.24,0x546466);
  buildings.push({ring:kiosk,base:0,height:3.94});
  return fabric;
}

function residence(k,buildings,plants){
  const [sw,se]=structures[165168180],f=frame(sw,se),w=f.lengthM,m=w/2;
  const yard=(u,v,x,z)=>[f(u,-v),f(x,-v),f(x,-z),f(u,-z)];
  const tile=0x3d4346,stone=0x9c9c94;
  function hall(ring,y,h){
    k.block(ring,y,h,stone,k.stone);
    buildings.push({ring,height:y+h,base:y});
  }
  const roof=(u,x,v,z,h,rise)=>{
    const c=(v+z)/2;
    for(const d of [v-.54,z+.54]){
      const e=f(u-.36,-d),b=f(x+.36,-d);
      k.solid.quad(pt(e,h),pt(b,h),pt(f(x+.36,-c),h+rise),pt(f(u-.36,-c),h+rise),linear(tile));
      k.beam(e,b,h-.21,.19,.24,walnut);
      k.beam(e,b,h-.025,.3,.1,tile);
      for(let a=u-.24;a<x+.3;a+=.34)
        k.tube(f(a,-d),f(a,-c),h+.03,h+rise,.051,0x515659,k.solid,4);
    }
    k.beam(f(u-.56,-c),f(x+.56,-c),h+rise-.01,.29,.24,0x545651);
    for(const a of [u-.27,x+.27])for(const d of [v,z]){
      const dir=d<c?-1:1;
      k.tube(f(a,-c),f(a,-d),h+rise+.12,h+.32,.143,0x71716b);
      k.tube(f(a,-d),f(a,-d-dir*.69),h+.32,h+.47,.134,0x656761);
      if(u===0)k.stone.tri(pt(f(a,-c),h+rise),pt(f(a,-d),h-.05),pt(f(a,-c),h-.05),linear(stone));
    }
  };
  k.floor(yard(-.65,-4.1,w+.65,47),.122,0xb2aea4);
  k.ribbon([[609.5,-1456.2],f(m,-46),f(m,-42)],3,.143,0xd8d0bf);
  for(let i=0;i<4;i++){
    const v=12*i,z=v+7,h=i===0?6.47:7.1;
    for(const [a,b] of [[0,m-1.52],[m+1.52,w]])hall(yard(a,v,b,z),.1,h-.1);
    hall(yard(m-1.52,v,m+1.52,z),3.23,h-3.23);
    roof(0,w,v,z,h,1.67);
    for(const d of [v,z]){
      const s=d===v?1:-1;
      const face=(u,off)=>f(u,-d+s*off);
      for(const y of [.24,3.45,h-.47]){
        if(y<1){
          for(const [a,b] of [[0,m-1.51],[m+1.51,w]])k.beam(face(a,.06),face(b,.06),y,.18,.21,0x666661);
        }else k.beam(face(0,.06),face(w,.06),y,.18,.21,0xc1bfb1);
      }
      for(let j=-3;j<=3;j++){
        const a=m+j*3.55;
        for(let level=0;level<2;level++){
          if(!level&&!j)continue;
          const y=level?4.05:1,ww=level?1.13:.95;
          k.face(k.glass,face(a-ww,.101),face(a+ww,.101),y,1.81,0x493c32);
          for(const dx of [-1,-.5,0,.5,1])k.box(face(a+dx*ww,.147),y,.09,.113,1.8,walnut);
          for(const dy of [0,1.39,1.81])k.beam(face(a-ww-.12,.14),face(a+ww+.12,.14),y+dy,.09,.09,walnut);
          k.beam(face(a-ww-.14,.15),face(a+ww+.14,.15),y-.09,.34,.12,0xd1cabd);
        }
      }
      for(const a of [m-1.63,m+1.63]){
        k.box(face(a,.25),.15,.36,.43,3.28,walnut);
        k.box(face(a,.26),.15,.54,.55,.39,stone);
      }
      k.beam(face(m-2.5,.31),face(m+2.5,.31),3.85,.87,.18,tile);
      k.beam(face(m-2,.2),face(m+2,.2),3.06,.42,.76,walnut);
      k.beam(face(m-1.48,.441),face(m+1.48,.441),3.14,.08,.59,0x1f2321);
      k.face(k.lights,face(m-1.29,.34),face(m+1.29,.34),2.93,.055,0xffcb80);
    }
    if(i===3)break;
    for(const side of [-1,1]){
      const a=side<0?0:w-3.6,b=a+3.6;
      hall(yard(a,z,b,v+12),.12,5.47);
      roof(a,b,z,v+12,5.6,.92);
      const row=side<0?5.12:w-5.12;
      k.floor(yard(row-.89,z+.8,row+.89,v+11.2),.16,0x504f46);
      for(let j=0;j<5;j++)plants.leaf(f(row,-z-1.2-j*.64),.62,.73,.7,0x596b35);
    }
  }
  k.sign(f(m-1.34,.49),f(m+1.34,.49),3.22,.43,11,0xefcb82);
  k.sign(f(m+1.4,-43.49),f(m-1.4,-43.49),3.22,.43,10,0xefcb82);
  k.beam(f(m+2.56,.13),f(m+5.95,.13),1.28,.15,.8,0x342c23);
  k.sign(f(m+2.74,.22),f(m+5.77,.22),1.44,.48,10,0xffe8bc);
}

function services(k,buildings){
  for(const [id,h] of [[165168178,4.05],[165168179,5.68],[166545281,3.5]]){
    const ring=structures[id];
    k.block(ring,0,h,0xa69e93,k.stone);
    buildings.push({ring,height:h,base:0});
    edges(ring,(a,b)=>{
      const f=frame(a,b),l=f.lengthM;
      k.beam(a,b,h-.29,.54,.38,0x556066);
      for(let j=.4;j<l-2;j+=2.48)k.face(k.glass,f(j,.04),f(j+1.94,.04),.53,h-1.38,0x46626c);
    });
    k.floor(ring,h+.02,id===165168179?0x394043:0x8eacb4,k.solid);
  }
}

// Round corners only between survey knots. Every junction and stair toe
// remains fixed, including the closing segment of the magnolia loop.
function pathCurve(path){
  if(path.length<4)return path;
  const closed=len(path[0],path.at(-1))<.001;
  const points=closed?path.slice(0,-1):path;
  const curve=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)),closed);
  const dense=curve.getPoints((path.length-1)*4).map(p=>[p.x,p.z]);
  return dense;
}
function paving(k,plants){
  // The oval entrance court extends beyond the older rectangular paved ways.
  const plaza=frame([614,-1628],[625,-1609]);
  const oval=(r,w)=>circle([0,0],1,44).map(([x,z])=>plaza(r*x,w*z));
  k.floor(oval(26.9,11.9),.105,0xcdad8a);
  k.floor(oval(26.3,11.46),.11,0xefe0c7);
  k.floor([[591,-1646],[608,-1653],[622,-1646],[630,-1625],[635,-1616],[625,-1605],[605,-1617]],.101,0xceb393);
  k.floor([[628,-1624],[620,-1638],[628,-1638],[634,-1626]],.106,0xc8a984);

  for(const [id,ring] of Object.entries(plazas))k.floor(ring,id==='144724514'?.122:.103,0xe2d5c1);
  let order=0;
  for(const [id,[width,line]] of Object.entries(paths)){
    const major=id==='40779578',y=major?.143:.091+.0014*order++,orange=major||+id<40779601;
    const trail=pathCurve(line);
    k.ribbon(trail,width+.26,y-.017,0xcbbfac);
    const ends=k.ribbon(trail,width,y,orange?0xcb8867:0xd2c6b1);
    if(!major)continue;
    for(let i=1;i<ends.length;i++){
      const a=ends[i-1],b=ends[i],f=frame(a.p,b.p);
      for(let d=1;d<f.lengthM;d+=2.35)
        k.beam(f(d,-2.49),f(d,2.49),y+.002,.024,.005,0xa96753);
      if(i%8||i>=32&&i<=56||i===160)continue;
      const p=b.left;
      k.tube(p,p,.03,3.3,.058,0x434543);
      k.tube(p,p,3.28,3.61,.152,0xffe1af,k.lights);
      k.tube(p,p,3.61,3.7,.235,0x404441);
    }
  }
  // Surveyed seats along the garden paths. A few groups have backless stone benches.
  for(const [x,z,back] of [[550,-1547.6],[587.5,-1721.7],[538.9,-1701.9,1],[586.9,-1684.3],
    [546.9,-1533.7,1],[520.7,-1723.2],[543.9,-1733],[559.9,-1734],[585.2,-1685.6],
    [558.9,-1694.8,1],[514.6,-1713.1,1],[573.7,-1690.9,1],[548.2,-1536.4,1],[590.8,-1719],
    [516.5,-1716.1,1],[576.8,-1689.3,1],[562.5,-1694.4,1],[522.5,-1724.8],[541.3,-1731.9],
    [519.9,-1716.8],[556.9,-1734.5],[535.7,-1703.4,1],[521.3,-1718.4],[549.6,-1544.9]]){
    let d=Infinity,dir;
    for(const [,line] of Object.values(paths))for(let j=1;j<line.length;j++){
      const f=frame(line[j-1],line[j]),[a,b]=f(0),[u,v]=f(1);
      const s=Math.max(0,Math.min(f.lengthM,(x-a)*(u-a)+(z-b)*(v-b))),r=len([x,z],f(s));
      if(r<d){d=r;dir=frame([x,z],[x+u-a,z+v-b]);}
    }
    if(back)k.bench(dir(-.93),dir(.93),.097);
    else k.beam(dir(-.95),dir(.95),.07,.55,.47,0xafa599);
  }
  edges(lake,(a,b,i)=>{
    k.face(k.stone,a,b,-.38,.45,0x706e60);
    k.beam(a,b,.041,.36,.077,0xb5aa97);
    if(i<26||i>38)return;
    const f=frame(a,b);
    for(let t=.54;t<f.lengthM;t+=.93)plants.leaf(f(t,.82),.42,.81,.62,0x638332);
  });
  for(const [id,first,last] of [[40779598,2,13],[40779597,1,6],[40779578,28,39],[307118707,4,7]]){
    const [w,path]=paths[id];
    for(let i=first;i<last;i++){
      const f=frame(path[i-1],path[i]);
      const side=id===40779578?-1:1;
      for(let d=2.5;d<f.lengthM-3;d+=1.29){
        const p=f(d,side*(w/2+1.46));
        plants.leaf(p,.49,1.14,.52+plants.rand()*.3,i%5?0x537133:0x8d5239);
      }
    }
  }
  const stand=frame([628.8,-1629.6],[630.5,-1626.2]);
  k.beam(stand(0),stand(3.8),.11,.3,1.29,0x56534b);
  k.sign(stand(.2,.16),stand(3.6,.16),.72,.44,13);
}

// Soft relief inside the lawns, kept clear of the surveyed paving and water.
// The shared profile also sets the base of each tree in its canopy batch.
const knolls=[[544,-1486,28,1.67],[506,-1500,20,.98],[689,-1500,31,1.55],
  [573,-1710,13,.78],[456,-1585,13,.84],[426,-1615,8,.54],[613,-1532,26,1.22],
  [497,-1660,11,.63],[578,-1457,9,.55]];
export function lawnY(x,z){
  let h=.024;
  for(const [u,v,r,y] of knolls){
    const t=Math.max(0,1-((x-u)**2+(z-v)**2)/(r*r));
    h+=y*t*t;
  }
  return h;
}
function contour(turf){
  const tone=linear(0x75974c);
  for(const [x,z,r] of knolls){
    let prev;
    for(let j=0;j<=9;j++){
      const rim=circle([x,z],j*r/9,28).map(p=>pt(p,lawnY(...p)+(j===9?-.006:.002)));
      if(prev)edges(rim,(a,b,i)=>{
        const u=(i+1)%rim.length;
        if(j>1)turf.tri(prev[i],prev[u],b,tone);
        turf.tri(prev[i],b,a,tone);
      });
      prev=rim;
    }
  }
}

// Ballistic jets. Each particle has a phase and repeats on its own parabola.
// One draw call, independent of the frame rate and without a CPU particle loop.
function jets(model){
  const pos=[],spec=[],phase=[];
  function spray(x,z,dx,dz,height,count,spread){
    for(let i=0;i<count;i++){
      const a=i*2.39996,r=spread*Math.sqrt(i/count);
      pos.push(x,-.16,z);
      spec.push(dx+Math.sin(a)*r,dz+Math.cos(a)*r,height*(1-.24*r/spread));
      phase.push((i*.618034)%1);
    }
  }
  spray(554,-1622,0,0,50,1900,4.1);
  for(const [n,r,R,h] of [[12,2,8,13],[24,11,5,4.7],[24,12.1,16,2.7]])
    for(let i=0;i<n;i++){
      const a=i*2*Math.PI/n,c=Math.cos(a),s=Math.sin(a);
      spray(554+c*r,-1622+s*r,(R-r)*c,(R-r)*s,h,112,.56);
    }
  const geometry=new T.BufferGeometry();
  for(const [attr,ar,n] of [['position',pos,3],['jet',spec,3],['seed',phase,1]])
    geometry.setAttribute(attr,new T.Float32BufferAttribute(ar,n));
  geometry.boundingSphere=new T.Sphere(new T.Vector3(554,23,-1622),34);
  const uniforms={t:{value:0},night:{value:0},scale:{value:900}};
  const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec3 jet;
      attribute float seed;
      uniform float t,scale;
      varying float phase,edge;
      void main(){
        float h=jet.z*mix(.58,1.,.5+.5*sin(t*.6+jet.z*.031));
        float u=fract(seed+t/sqrt(.8155*jet.z));
        vec3 p=position+vec3(jet.x*u,4.*u*(1.-u)*h,jet.y*u);
        vec4 v=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp((.16+.007*h+u*.26)*scale/-v.z,1.,22.);
        phase=u;
        edge=length(jet.xy);
      }`,
    fragmentShader:`
      uniform float night;
      varying float phase,edge;
      void main(){
        float a=1.-smoothstep(.04,.5,distance(gl_PointCoord,vec2(.5)));
        vec3 cold=mix(vec3(.84,.95,1.),vec3(.16,.71,1.),night);
        vec3 col=mix(cold,vec3(1.,.62,.28),night*max(0.,1.-edge*.27));
        gl_FragColor=vec4(col,a*(.65-.41*phase));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  const drops=new T.Points(geometry,mat);
  drops.name='人工湖 · 中央高喷与三圈组合喷泉';
  drops.onBeforeRender=renderer=>{
    uniforms.t.value=(performance.now()*.001)%4096;
    uniforms.scale.value=renderer.domElement.height;
  };
  model.group.add(drops);
  const release=model.release;
  model.release=()=>{mat.dispose();release();};
  return v=>uniforms.night.value=Number(!!v);
}

export function centralGreen(k,night,grass){
  const plants=planting(40779542),buildings=[],turf=new Batch();
  k.floor(green.park,.024,0x75974c,turf,[lake]);
  contour(turf);
  paving(k,plants);
  const roof=conch(k,buildings);
  residence(k,buildings,plants);
  services(k,buildings);
  const sculptures=gardenSculptures(k,plants,buildings);
  const model=k.finish(night,false),{group}=model;
  model.buildings=buildings;
  koi(model);
  const fabric=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const sail=roof.mesh(fabric);
  sail.name='中心绿地 · 海螺形张拉膜';sail.castShadow=true;sail.receiveShadow=true;
  sail.userData.flightStructure=true;
  const mat=grass??new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const lawn=turf.mesh(mat);
  lawn.name='陆家嘴中心绿地 · 草坪';lawn.receiveShadow=true;lawn.userData.walkSurface='grass';
  group.add(lawn,sail);
  const release=model.release;
  model.release=()=>{if(!grass)mat.dispose();fabric.dispose();release();};
  const change=plants.install(model),spray=jets(model),art=sculptures(model),set=model.setNight;
  model.setNight=v=>{
    set(v);change(v);spray(v);art(v);
    fabric.emissive.setHex(v?0xa8997c:0);
  };
  model.setNight(night);
  return model;
}
