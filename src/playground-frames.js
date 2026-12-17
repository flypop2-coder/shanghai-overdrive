import {gamePanels} from './playground-graphics.js';
import * as T from 'three';
import {linear,meshInto,Batch} from './city-geometry.js';
import {len,edges,pt,mix} from './pujiang-detail.js';
import {outdoor,indoor,airRing,airStair,courtRadius,gardenLevel} from './playground-site.js';

const white=0xedede6,ink=0x202635,navy=0x103266,steel=0xa2a5a6,alum=0xdfdfdc;
export const hoopText=['HOOP PARK','AIR HOOP','playground X','PLAYERS LOUNGE','五楼 · 空中球场',
  'L1  ·  10B','下行 · 地面','活力舞台','上海北外滩',...gamePanels];

function basket({k,wall,guard,sportStart},court,side){
  const {f,y}=court;
  const at=(u,v)=>f(u*side,(14-v)*side);
  const left=at(-.902,1.2),right=at(.902,1.2);
  // Basket, backboard, bent support arm, base pads and floor rollers.
  const pad=[at(-.678,-3.136),at(.678,-3.136),at(.678,-1.24),at(-.678,-1.24)];
  k.block(pad,y+.053,.793,ink);
  edges(pad,(a,b)=>wall(a,b,y,2.85));
  k.block([at(-.42,-1.87),at(.42,-1.87),at(.42,-1.301),at(-.42,-1.301)],y+.771,1.741,navy);
  k.sign(at(.354,-1.275),at(-.354,-1.275),y+1.349,.172,sportStart+(court===outdoor?1:0));
  for(const t of [-1,1]){
    for(const v of [-2.913,-1.443]){
      k.tube(at(.622*t,v),at(.707*t,v),y+.111,y+.111,.111,0x151617,k.solid,10);
    }
    const main=at(t*.24,-1.472);
    k.tube(main,main,y+.664,y+3.976,.096,ink);
    k.tube(at(t*.372,-2.799),main,y+.784,y+3.866,.067,ink);
    k.tube(main,at(t*.118,1.16),y+3.937,y+3.323,.084,ink);
    k.tube(at(t*.211,-1.47),at(0,.66),y+2.447,y+3.441,.046,ink);
    k.tube(at(t*.121,.391),at(t*.696,1.19),y+3.481,y+3.887,.032,ink);
    k.tube(at(.891*t,1.185),at(.891*t,1.185),y+2.927,y+3.975,.029,ink,k.solid,4);
    k.tube(at(t*.295,1.221),at(t*.295,1.221),y+3.007,y+3.463,.019,white,k.solid,4);
  }
  k.face(guard,left,right,y+2.93,1.05,0xb3ccd2);
  for(const h of [2.946,3.947])k.beam(left,right,y+h,.069,.057,ink);
  for(const h of [3.031,3.431])k.beam(at(-.293,1.223),at(.293,1.223),y+h,.035,.033,white);
  k.beam(at(0,1.18),at(0,1.442),y+2.987,.178,.063,0xc34425);
  const net=(j,h)=>at((.228-.139*h+.053*h*h)*Math.cos(j*Math.PI/8),
    1.575+(.228-.139*h+.053*h*h)*Math.sin(j*Math.PI/8));
  for(let j=0;j<16;j++){
    k.tube(net(j,0),net(j+1,0),y+3.049,y+3.049,.0156,0xff5923,k.solid,6);
    for(let i=0;i<4;i++){
      const a=i/4,b=a+.25,J=j+i*.5;
      for(const side of [-.5,.5])k.tube(net(J,a),net(J+side,b),y+3.031-.41*a,y+3.031-.41*b,
        .0034,0xebe6d6,k.solid,3);
    }
  }
}

function fence(ctx,mesh){
  const {k,wall,lamp}=ctx;
  const {f,w,l,y}=outdoor;
  const side=w*.5-.082,end=l*.5-.082,r=courtRadius-.082;
  let offset=0;
  const panel=(p,q,H)=>{
    const L=len(p,q),n=Math.ceil(L/2.696);
    const f=(i)=>mix(p,q,i/n);
    for(let i=0;i<n;i++){
      const a=f(i),b=f(i+1);
      k.tube(a,a,y,y+H,.05,alum,k.solid,6);
      k.beam(a,b,y+H-.057,.069,.075,alum);
      k.beam(a,b,y+.041,.073,.126,alum);
      if(H>2)for(const h of [1.136,2.981,4.606])k.beam(a,b,y+h,.051,.068,alum);
      wall(a,b,y,H);
    }
    const d=offset+L;
    mesh.quad(pt(p,y+.163),pt(q,y+.163),pt(q,y+H),pt(p,y+H),linear(0xd9deda),
      [[offset,.163],[d,.163],[d,H],[offset,H]]);
    offset=d;
  };
  panel(f(side,-end+r),f(side,end-r),5.662);
  for(const t of [-1,1]){
    const arc=(j,u)=>f(u*(side-r+r*Math.cos(j*Math.PI/16)),t*(end-r+r*Math.sin(j*Math.PI/16)));
    for(const u of [1,-1]){
      const H=u===1?5.662:1.225;
      for(let i=0;i<8;i++)panel(arc(i,u),arc(i+1,u),H);
      panel(arc(8,u),f(t>0?0:u>0?airStair.right:airStair.left,t*end),H);
    }
  }
  panel(f(-side,-end+r),f(-side,end-r),1.223);
  const edge=f(airStair.right,-end);
  k.tube(edge,edge,y,y+5.663,.058,alum);
  for(const u of [-1,1]){
    const x=u*side;
    k.tube(f(x,-end+r),f(x,end-r),y+1.277,y+1.277,.036,steel);
  }
  for(let i=0;i<6;i++){
    const d=(i-2.5)*4.806;
    const p=f(side+.017,d);
    k.tube(p,p,y,y+6.835,.073,white);
    for(const t of [-1,1]){
      const a=f(side-.244,d+.266*t),b=f(side-.244,d+1.242*t);
      k.tube(p,a,y+6.663,y+6.787,.046,steel);
      k.beam(a,b,y+6.842,.295,.105,steel);
      k.beam(a,b,y+6.701,.323,.143,white);
      k.tube(a,b,y+6.731,y+6.731,.134,0xfff6da,lamp,5);
    }
  }
}
function fenceMesh(batch,k){
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,transparent:true,
    depthWrite:false,opacity:.55});
  mat.customProgramCacheKey=()=> 'playground-fence';
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 pitchUV;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\npitchUV=uv;');
    shader.fragmentShader='varying vec2 pitchUV;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',`
      vec2 pitch=pitchUV*vec2(12.,11.);
      vec2 width=fwidth(pitch);
      vec2 lines=1.-smoothstep(vec2(.024),.041+min(width*.62,.44),abs(fract(pitch+.5)-.5));
      float fade=1.-smoothstep(.064,.79,max(width.x,width.y));
      diffuseColor.a*=mix(.15,max(lines.x,lines.y),fade);
      #include <opaque_fragment>
    `);
  };
  const screen=meshInto(k.group,batch,mat);
  screen.name='空中球场 · 白色围网';screen.renderOrder=2;
  return mat;
}

function airStairs({k,lamp,wall,sportStart}){
  const {f,w,l,y}=outdoor;
  const x=-w*.5,z=-l*.5,h=gardenLevel;
  const {left,right,deep,count:n,run}=airStair;
  const ring=airRing();
  k.block(ring,h-.033,y-h+.015,0x4c4c4b);
  // At the north end a short flight rises behind the hoop. Leave the
  // same opening in the lower plinth and in the upper white fence.
  edges(ring,(a,b,i)=>{if(i!==26)wall(a,b,h-.082,y-h+.042);});
  wall(f(right,z),f(-x-courtRadius,z),h-.08,y-h+.043);
  wall(f(x+courtRadius,z),f(left,z),h-.08,y-h+.043);
  k.face(k.solid,f(x-.032,z+3.664),f(x-.032,-z-3.664),h,y-h-.058,0x342e2b);
  k.sign(f(x-.079,-9.085),f(x-.079,8.635),h+.21,1.56,sportStart+2,0xfff2e2);
  k.beam(f(x-.024,z+3.646),f(x-.024,-z-3.646),y-.082,.185,.133,0xe7ded3);
  for(const d of [-11.655,11.655]){
    const p=f(x-.141,d);
    k.tube(p,p,h,h+3.202,.138,ink,k.solid,4);
    k.beam(f(x-.329,d-.46),f(x-.329,d+.46),h+3.094,.354,.23,ink);
    k.face(lamp,f(x-.51,d-.395),f(x-.51,d+.395),h+3.116,.136,0xffedb7);
  }
  const rear=z-deep,rise=(y-h)/n;
  const landing=f.rect(left,rear,right,z+.015);
  k.block(landing,h-.045,y-h+.026,navy);
  k.floor(landing,y,0x136cb7,k.deck);
  const back=f(left-run*n,rear),corner=f(right,rear);
  for(const [a,b]of [[back,corner],[corner,f(right,z)]]){
    k.beam(a,b,h-.02,.153,y-h+2.687,0x99978c);
    wall(a,b,h-.056,y-h+2.73);
    k.beam(a,b,y+2.653,.202,.06,0xcfcebf);
  }
  k.sign(f(left+.41,rear+.091),f(right-.31,rear+.091),y+1.03,.66,sportStart+2);
  k.sign(f(right-.21,rear-.088),f(left-1.515,rear-.088),h+2.08,.95,sportStart+1);
  for(let i=0;i<n;i++){
    const u=left-(n-i)*run,t=h+(i+1)*rise;
    k.block(f.rect(u,rear,u+run+.005,z),h-.029,t-h+.029,0xbeb7ab);
    k.floor(f.rect(u,rear,u+run+.006,z),t+.004,0xcac4b9,k.deck);
    k.face(lamp,f(u-.004,rear),f(u-.004,z),t-.056,.032,0xffedb7);
  }
  for(const v of [z,rear+.107]){
    const a=f(left-run*n,v),b=f(left,v);
    wall(a,b,h-.07,y-h+1.16);
    k.tube(a,b,h+1.068,y+1.068,.039,white);
    for(let i=0;i<=6;i++){
      const p=mix(a,b,i/6),base=h+i*2*rise;
      k.tube(p,p,base,base+1.067,.031,alum);
    }
    k.tube(a,b,h+.616,y+.616,.021,alum,k.solid,5);
  }
}
export function courtFrames(ctx){
  const screen=new Batch();
  airStairs(ctx);fence(ctx,screen);
  for(const t of [-1,1]){
    basket(ctx,indoor,t);basket(ctx,outdoor,t);
  }
  return model=>{
    const mesh=fenceMesh(screen,ctx.k),release=model.release;
    model.release=()=>{mesh.dispose();release();};
  };
}
