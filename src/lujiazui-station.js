import {frame,pt,edges} from './pujiang-detail.js';
import {linear} from './city-geometry.js';
import {stationExits} from './century-site.js';

// The six entrances lead to the Line 2 concourse. Photos of
// the glazed wings predate some of the 2 / 14 interchange wayfinding.
export function stationBoard(g,index){
  const light=index===1,ink=light?'#1e2930':'#f4f4ec';
  g.fillStyle=light?'#e9eaeb':'#10161b';g.fillRect(0,0,1024,256);
  g.textAlign='center';g.textBaseline='middle';
  function text(txt,x,y,size,col=ink){
    g.font='500 '+size+'px "PingFang SC",sans-serif';g.fillStyle=col;g.fillText(txt,x,y);
  }
  g.fillStyle='#8fbb38';g.fillRect(26,55,102,146);
  text('2',77,130,114,'#1d2719');
  g.fillStyle='#646a4b';g.fillRect(132,55,106,146);
  text('14',185,130,89,'#fff');
  text('号线',290,104,43);text('Line 2,14',289,164,26);
  text('陆家嘴站',540,98,80);text('Lujiazui Station',540,184,39);
  const wide=String(index).length>1;
  text(String(index),wide?798:821,129,wide?110:143);text('号口',936,106,54);
  text('Entrance',936,172,26);
}

const teal=0x17645a,grey=0x858f90,white=0xd9d9d2,steel=0xb8bcba;
const pane=linear(0x6d9e99);
export function subwayEntrances(k,sign,panes,plants){
  for(const [i,x,z,dx,dz] of stationExits){
    const attached=i===2||i===3,wing=i===4||i===5,west=i===1,ifc=i===6;
    const offset=i===2?-6.48:i===3?-6.35:0,axis=frame([x,z],[x+dx,z+dz]);
    const at=(s,d)=>axis(s+offset,d);
    const L=[0,10,3.55,3.81,14.48,14.21,18.7][i];
    const w=west?3.34:attached?2.6:ifc?2.47:2.66;
    const h=west?4.61:attached?5.24:wing?3.84:4.28;
    const rect=(lo,hi,a,b)=>[at(lo,a),at(hi,a),at(hi,b),at(lo,b)];
    const bar=(s,u,v,y,r,col)=>k.tube(at(s,u),at(s,v),y,y,r,col);
    const post=(s,d,y,Y,r,col)=>k.tube(at(s,d),at(s,d),y,Y,r,col,k.solid,10);
    const screen=(a,b,y,H)=>panes.quad(pt(a,y),pt(b,y),pt(b,H),pt(a,H),pane);
    const apron=wing?3.37:ifc?4.71:w+1.24;
    const forecourt=rect(-3.42,Math.min(2.75,L),-apron,apron);
    k.floor(forecourt,.098,0xb9b8b1);
    edges(forecourt,(a,b)=>k.face(k.solid,a,b,-.45,.54,0x8c8d89));
    if(wing){
      // The public footway runs past the two stairs on the same side
      // of the road, next to the hedge. The last metres turn at exit 5.
      if(i===4){
        const f=frame([x,z],stationExits[4].slice(1,3)),end=f.lengthM+16;
        // Way 10689649 is 3.70 m from this axis at the nearest kerb.
        const pavement=[f(-8.4,-7.1),f(end,-7.1),f(end,3.51),f(-8.4,3.51)];
        k.floor(pavement,.091,0xa4a4a2);
        edges(pavement,(a,b)=>k.face(k.solid,a,b,-.44,.53,0x92928c));
        for(let j=0;j<4;j++)k.beam(f(-8.4,-5.71+j*.071),f(end,-5.71+j*.071),.093,.037,.009,0xbeac76);
      }
      for(let d=.45;d<L;d+=1.34){
        k.floor(rect(d,d+.25,-1.01,1.01),h-.058,0xfff7d3,k.lights);
      }
    }
    const low=wing||i===3?.312:.128;
    if(low>.2){
      k.floor(rect(-1.1,-.68,-w,w),.202,0xadafae);
      k.face(k.stone,at(-1.1,-w),at(-1.1,w),.05,.152,steel);
      k.face(k.stone,at(-.68,-w),at(-.68,w),.19,.122,grey);
      for(let j=-w+.02;j<w-.12;j+=.22)
        k.beam(at(-1.09,j),at(-1.09,j+.128),.2,.065,.01,0xe9bc59);
    }
    k.floor(rect(-.68,L,-w,w),low,0xb5b2a9);
    // The game stops at the landing. Retain the full visual depth of
    // the canopy without making a false opening into the road tunnel.
    const stop=attached?L-.33:3.57;
    k.face(k.walls,at(stop,-w),at(stop,w),-.2,3.6,grey);
    if(wing){
      screen(at(L,w),at(L,-w),.76,h);
      k.beam(at(L,-w),at(L,w),-.22,.34,1.11,grey);
      for(let j=-2;j<=2;j++)post(L,j*w/2,.68,h,.067,teal);
    }else{
      k.face(k.glass,at(L,-w),at(L,w),.12,h-.12,0x45615e);
    }
    // A tiled apron, tactile approach and contrasting strip at the top riser.
    if(!attached){
      for(let j=0;j<4;j++)k.beam(at(-3.4,j*.073),at(-1.12,j*.073),.099,.038,.012,0xbda875);
      for(let j=0;j<3;j++)bar(-1.34-j*.086,-1.08,1.08,.11,.015,0xcdad63);
    }
    for(const s of [-1,1]){
      const d=s*w;
      k.face(k.walls,at(0,d),at(L,d),-.24,h+.18,grey);
      k.beam(at(-.71,d),at(L,d),-.25,.38,1.19,0x9b9893);
      k.beam(at(-.71,d),at(L,d),.93,.412,.085,steel);
      if(wing){
        screen(at(.13,d),at(L,d),1,h-.15);
        for(let j=0;j<3;j++){
          const a=(j+.5)*L/3;
          for(const m of [-1,1])k.tube(at(a,d),at(a+m*1.48,d),.94,h,.155,teal,k.solid,4);
          k.box(at(a,d),.94,.32,.32,.32,teal);
        }
      }else{
        k.face(k.glass,at(.21,d),at(L,d),.98,h-.98,0x658480);
        for(let t=.5;t<L;t+=1.27)post(t,d,.78,h,.046,steel);
        for(const y of [1.55,2.97])k.beam(at(.1,d*.95),at(L,d*.95),y,.06,.06,steel);
      }
      k.beam(at(0,d),at(L,d),h-.23,.33,.25,steel);
      k.beam(at(-.17,d),at(.31,d),low,wing?.17:.46,h-low,west?white:steel);
      for(let a=.73;a<L;a+=2.45){
        const r=rect(a,Math.min(a+1.17,L),s*1.14-.093,s*1.14+.093);
        k.floor(r,h-.032,0xfff4d8,k.lights);
      }
      if(L>5)k.beam(at(3,s*1.91),at(L-1,s*1.91),low+.74,.073,.11,0x3a4344);
    }
    // Flat white folded eave at exit 1, roll-formed nose at exits 4/5.
    const over=west?1.95:wing?1.53:.44;
    const width=w+(west?.87:wing?.38:.24);
    const roof=rect(-over,L,-width,width);
    k.floor(roof,h,white,k.solid);
    k.block(roof,h,west?.17:.298,west?0xe9eae6:steel);
    if(wing){
      bar(-over,-width,width,h+.1,.236,grey);
      for(let a=-over+.31;a<L;a+=.68)k.beam(at(a,-width),at(a,width),h-.034,.043,.041,grey);
    }
    if(west){
      for(const d of [-w,w]){
        k.beam(at(0,d),at(L,d),.09,.42,h,white);
        k.beam(at(.5,d*1.08),at(L-.26,d*1.08),1.19,.16,2.94,0x7e9b9b);
      }
      k.beam(at(-.29,-w),at(-.29,w),3.81,.25,h-3.81,white);
    }
    if(attached){
      for(let a=h-.118;a>(i===2?3.2:4.15);a-=.12)bar(-.06,-w+.06,w-.06,a,.022,grey);
      const ink=i===2?0x1c3952:0x34534e;
      k.face(k.solid,at(L-.055,-w),at(L-.055,w),.065,h-.12,ink);
      for(const d of [-w+.25,w-.25]){
        if(i===2)k.face(k.lights,at(.36,d),at(L,d),1.28,1.05,0x155084);
        post(L-.16,d,low,h,.095,steel);
        k.box(at(.35,d),3.3,.19,.172,2.1,grey);
      }
      for(const y of [.42,1.68,2.96])bar(L-.079,-w,w,y,.035,steel);
      for(let j=-3;j<=3;j++)post(L-.127,j*.61,low,h,.032,grey);
      k.beam(at(L-.21,-w),at(L-.21,w),2.91,.195,.068,white);
      k.face(k.lights,at(L-.24,-1.77),at(L-.24,1.77),2.82,.053,0xe9ffff);
      if(i===3)for(const u of [-.9,1.33])k.beam(at(L-.2,u),at(L-.2,u+.091),.58,.082,2.26,steel);

    }
    if(wing||ifc){
      for(const v of [-1,1]){
        const d=v*(w+(wing&&v>0?.32:.68));
        for(let s=2.5;s<L;s+=.51)if(!ifc||v<0)
          plants.leaf(at(s,d),.401,.56,.462,0x39592d);
      }
    }
    if(ifc){
      // Enclosed advertising return with high clerestory. The panels are
      // neutral so that seasonal campaigns are not frozen into the map.
      const right=w+3.61;
      k.block(rect(-.13,L,w-.08,right),-.15,h+.32,0xc6b8a7);
      k.beam(at(-.18,w),at(-.18,right),-.13,.21,.73,grey);
      for(let n=0;n<4;n++){
        const a=w+n*.9;
        k.beam(at(-.201,a+.012),at(-.201,a+.892),.61,.061,h-.56,n%2?0xb29a82:0xd8c6b1);
      }
      for(let n=0;n<6;n++){
        const a=n*L/6;
        k.beam(at(a,-w-.18),at(a+L/6-.054,-w-.18),.52,.2,h-.38,[0xe8ebe7,0xbea390,0x73999c][n%3]);
      }
      k.beam(at(-.27,-w-.24),at(-.27,right),h,.21,.19,steel);
      for(const d of [-w+.228,w-.228]){
        k.face(k.solid,at(.23,d),at(L,d),.82,h-.86,0x1a504d);
        for(const y of [1.42,2.56])k.face(k.lights,at(.23,d*.995),at(L,d*.995),y,.052,0xffedc9);
        for(let a=1;a<L;a+=.76)post(a,d*.984,1,h,.023,0x527471);
      }
    }
    // Queue dividers and escalator handrails vary between entrances.
    if(i!==5&&i!==6){
      const n=west?7:i===4?5:6;
      for(let j=0;j<n;j++){
        const d=(j/(n-1)-.5)*(2*w-.86);
        for(let a=.09;a<1.38;a+=.237)post(a,d,low,low+1.012,.028,steel);
        k.tube(at(.09,d),at(1.275,d),low+1.015,low+1.015,.039,steel);
      }
    }
    if(!attached){
      for(const d of [-1.77,-.43,.43,1.77]){
        k.tube(at(1.99,d),at(3.52,d),low+.98,low+.98,.065,0x2d3436);
        k.tube(at(3.52,d),at(5.74,d),low+.98,low+.04,.065,0x2d3436);
        k.beam(at(1.96,d),at(3.55,d),low,.108,.91,steel);
      }
      for(let a=2.14;a<5.7;a+=.233)k.beam(at(a,-1.74),at(a,1.74),low+.007,.203,.014,0x5d6768);
    }
    const Y=attached&&i===3?3.54:west?3.02:wing?2.91:2.69;
    k.beam(at(-.05,-w),at(-.05,w),Y,.23,.704,west?white:0x1b2528);
    sign(at(-.185,-w+.08),at(-.185,w-.08),Y+.009,.68,11+i);
    if(west||i===4){
      const q=w+(wing?.41:.93);
      k.beam(at(-1.79,q-.427),at(-1.79,q+.427),-.22,.19,3.17,0x253748);
      k.beam(at(-1.9,q-.384),at(-1.9,q+.384),.89,.06,1.85,white);
      sign(at(-1.939,q-.363),at(-1.939,q+.363),2.52,.156,11+i);
      for(let j=0;j<6;j++)k.beam(at(-1.94,q-.34),at(-1.94,q+.34),1.823+j*.102,.018,.014,0x62777a);
      for(let j=0;j<2;j++)k.beam(at(-1.94,q-.23+j*.16),at(-1.94,q-.18+j*.16),1.09,.02,.57,j?0xb1b2ad:0x7eb147);
    }
    // Round red Metro disc on the side facing the footway.
    const d=i===4||west?w:-w;
    const loc=(u,h)=>pt(at(u,d+Math.sign(d)*(wing?.395:.285)),h);
    const center=wing?-1.02:.03,H=wing?h+.07:Y+.32;
    const line=[[-.32,0],[-.214,0],[-.135,.131],[0,-.107],[.135,.131],[.214,0],[.32,0]];
    for(let j=1;j<line.length;j++){
      const [a,b]=line[j-1],[u,v]=line[j];
      const side=d+Math.sign(d)*(wing?.399:.289);
      k.tube(at(center+a,side),at(center+u,side),H+b,H+v,.038,0xffffff,k.lights);
    }
    for(let j=0;j<30;j++){
      const p=(a,r)=>loc(center-r*Math.sin(a*Math.PI/15),H+r*Math.cos(a*Math.PI/15));
      k.lights.tri(loc(center,H),p(j,.338),p(j+1,.338),linear(0xcf2432));
      k.lights.quad(p(j,.338),p(j+1,.338),p(j+1,.392),p(j,.392),linear(white));
    }
  }
}

// A single material pass lights the paving under the six canopies. It
// stays below the footbridge, so no wash can bleed through onto the deck.
export function stationLights(material){
  const dusk={value:0};
  material.onBeforeCompile=shader=>{
    shader.uniforms.stationDusk=dusk;
    shader.vertexShader='varying vec3 metroPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nmetroPoint=position;');
    shader.fragmentShader='varying vec3 metroPoint;uniform float stationDusk;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      if(metroPoint.y<1. && stationDusk>.0){
        vec2 p=metroPoint.xz;
        vec2 u=p-vec2(231.1,-1538.07);
        float d=length(u-vec2(.915,.404)*clamp(dot(u,vec2(.915,.404)),0.,54.));
        d=min(d,distance(p,vec2(108.,-1637.)));
        d=min(d,distance(p,vec2(153.,-1608.)));
        d=min(d,distance(p,vec2(228.7,-1577.7)));
        d=min(d,distance(p,vec2(227.4,-1471.1)));
        totalEmissiveRadiance+=vec3(.24,.225,.186)*exp(-d*d*.063);
      }
    `);
  };
  material.customProgramCacheKey=()=>'lujiazui-landing';
  return night=>dusk.value=+!!night;
}
