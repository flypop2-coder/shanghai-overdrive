import {Batch,linear} from './city-geometry.js';
import {frame,pt} from './pujiang-detail.js';
import {atStreetGrade} from './street-elevation.js';
import {CanvasTexture,DoubleSide,MeshBasicMaterial,MeshStandardMaterial,SRGBColorSpace} from 'three';
import survey from '../tools/surveys/century-corridor.json' with {type:'json'};

// The stop_position and platform are separate OSM nodes. Fit the shelter
// to the island behind the stopping lane, never on its centre line.
const [x,z]=survey.platform;
const at=frame([x,z],[x+331,z+116.9]);
const steel=0x536365,aluminium=0xadb8b7,ink=0x223036;
export const stationCaptions=['世纪大道浦东南路','Century Avenue · South Pudong Road','公交车站','候车请在安全线内'];

function routeCard(){
  if(typeof document==='undefined')return null;
  const el=document.createElement('canvas');el.width=512;el.height=768;
  const g=el.getContext('2d');
  const type=(y,x,text,w,size,col,bold=false)=>{
    g.fillStyle=col;
    g.font=(bold?'bold ':'')+size+'px "PingFang SC",system-ui,sans-serif';
    g.fillText(text,x,y,w);
  };
  g.fillStyle='#e9ece5';g.fillRect(0,0,512,768);
  g.fillStyle='#154a4b';g.fillRect(0,0,512,122);
  type(63,22,'世纪大道浦东南路',468,54,'white',true);
  type(102,24,'CENTURY AVE  /  SOUTH PUDONG RD',460,24,'#c4e7df');
  type(163,24,'线路',172,25,'#45585a');
  type(163,231,'开往',220,25,'#45585a');
  for(const [i,[,ref,to]]of survey.buses.entries()){
    const y=177+67*i;
    if(i%2===0){g.fillStyle='#fafbf6';g.fillRect(0,y,512,66);}
    type(y+45,24,ref,157,36,'#0e5555',true);
    type(y+45,191,'→',32,34,'#ae5938');
    type(y+45,238,to,251,30,'#13242b');
  }
  g.fillStyle='#285359';g.fillRect(0,716,512,52);
  type(752,24,'文明乘车    有序候车',471,24,'white');
  const t=new CanvasTexture(el);t.colorSpace=SRGBColorSpace;t.anisotropy=4;
  return t;
}

export function station(k){
  const y=atStreetGrade(x,z)+.14;
  const glass=new Batch(),panel=new Batch(),tint=linear(0xadcacd);
  const section=(s,d,a,b,h,w,t,c)=>k.beam(at(s,d),at(a,b),y+h,w,t,c);
  // Stainless roof edge, recessed soffit, folded ribs, rear posts and
  // glare bands. Uprights stay on the back line, leaving a clear passage.
  for(let i=0;i<=6;i++){
    const s=i*3.28-9.84;
    const p=at(s,1.12);
    k.tube(p,p,y-.12,y+3.15,.085,steel,k.solid,10);
    k.tube(p,p,y,y+.166,.138,aluminium,k.solid,10);
    section(s,1.31,s,-1.25,2.873,.097,.215,steel);
    k.tube(at(s,1.11),at(s,-.33),y+2.28,y+2.94,.044,steel);
    if(i===6)continue;
    const a=at(s+.092,1.111),b=at(s+3.188,1.111);
    if(i!==1&&i!==4){
      glass.quad(pt(a,y+.194),pt(b,y+.194),pt(b,y+2.46),pt(a,y+2.46),tint);
      section(s+.08,1.12,s+3.2,1.12,.162,.066,.061,aluminium);
      for(const level of [1.09,1.158])section(s+.05,1.102,s+3.23,1.102,level,.007,.024,0xe9ece5);
    }
    if(i===1||i===4){
      section(s+.09,1.12,s+3.19,1.12,.24,.16,2.19,ink);
      section(s+1.62,1.02,s+3.1,1.02,.33,.041,2.004,0xbacac4);
      const a=at(s+.143,1.014),b=at(s+1.48,1.014);
      panel.quad(pt(b,y+.338),pt(a,y+.338),pt(a,y+2.344),pt(b,y+2.344));
      for(let j=0;j<8;j++){
        const h=.577+.212*j;
        section(s+1.76,.991,s+2.98,.991,h,.018,.029,0x385558);
        for(let n=0;n<7;n++){
          const t=s+1.84+n*.177;
          section(t-.013,.98,t+.013,.98,h-.028,.018,.082,0x656b62);
        }
      }
    }
    k.face(k.lights,at(s+.15,-.866),at(s+3.13,-.866),y+2.925,.042,0xffefd0);
    for(const d of [-.79,.345])
      k.floor([at(s+.172,d),at(s+3.108,d),at(s+3.108,d+.087),at(s+.172,d+.087)],y+2.922,0xffefd0,k.lights);
  }
  for(let i=0;i<8;i++){
    const d=-1.23+i*.33;
    const h=3.072-.053*(d+.3)**2;
    section(-10.12,d,10.12,d,h,.331,.061,aluminium);
  }
  for(const d of [-1.349,1.32])section(-10.15,d,10.15,d,2.865,.107,.248,ink);
  section(-10.16,-1.352,10.16,-1.352,2.866,.113,.045,0x49a792);
  section(-9.89,1.121,9.89,1.121,2.443,.219,.46,0x17484c);
  for(const c of [-6.55,3.32]){
    k.sign(at(c+1.52,.989),at(c-1.52,.989),y+2.602,.246,0);
    k.sign(at(c+1.45,.989),at(c-1.45,.989),y+2.483,.092,1,0xcce3e4);
  }
  for(const s of [-8.18,-1.64,1.64,8.18]){
    for(let i=0;i<5;i++){
      const d=.361+.081*i;
      section(s-1.29,d,s+1.29,d,.428,.072,.056,0x917052);
    }
    section(s-1.29,.738,s+1.29,.738,.626,.052,.162,0xab8461);
    for(const a of [-1.031,1.031]){
      section(s+a,.346,s+a,.77,0,.077,.448,steel);
      section(s+a,.734,s+a,.799,.403,.071,.38,steel);
    }
    for(const a of [-.44,.44]){
      section(s+a,.331,s+a,.757,.552,.044,.067,aluminium);
      for(const d of [.39,.687])section(s+a,d,s+a,d+.038,.473,.036,.094,steel);
    }
  }
  section(-10.9,.73,-10.9,1.146,-.07,.138,2.97,ink);
  section(-11.39,.947,-10.41,.947,1.64,.117,.94,0x195456);
  k.sign(at(-10.437,.873),at(-11.362,.873),y+1.992,.191,2);
  k.sign(at(-10.422,.873),at(-11.381,.873),y+1.78,.083,3);
  return model=>{
    const nightLevel={value:0};
    for(const o of model.group.children){
      if(!o.material?.isMeshLambertMaterial||o.userData.walkSurface==='grass')continue;
      const mat=o.material;
      mat.customProgramCacheKey=()=> 'century-station-soffit';
      mat.onBeforeCompile=shader=>{
        shader.uniforms.busLight=nightLevel;
        shader.fragmentShader='uniform float busLight;\n'+shader.fragmentShader
          .replace('#include <emissivemap_fragment>',`
            #include <emissivemap_fragment>
            if(busLight>.0){
              vec3 p=cameraPosition-vViewPosition*mat3(viewMatrix);
              vec2 strip=mat2(.9429,-.333,.333,.9429)*(p.xz-vec2(${x},${z}));
              float reach=1.-smoothstep(9.38,11.93,abs(strip.x));
              float spill=1.-smoothstep(.89,2.56,abs(strip.y+.13));
              float pools=.837+.163*cos(strip.x*1.9156);
              totalEmissiveRadiance+=vec3(1.,.927,.746)*diffuseColor.rgb*
                (.89*reach*spill*pools)*(1.-smoothstep(3.2,3.9,p.y));
            }
          `);
      };
    }
    const pane=new MeshStandardMaterial({vertexColors:true,metalness:.21,roughness:.152,
      opacity:.315,transparent:true,depthWrite:false,side:DoubleSide});
    const panels=glass.mesh(pane);panels.name='候车亭 · 防风玻璃';model.group.add(panels);
    const map=routeCard();
    const board=new MeshBasicMaterial({map,side:DoubleSide});
    const label=panel.mesh(board);label.name='世纪大道浦东南路 · 线路与方向';model.group.add(label);
    const {release}=model;
    model.release=()=>{pane.dispose();map?.dispose();board.dispose();release();};
    return night=>{nightLevel.value=+!!night;pane.envMapIntensity=night?.91:1.6;board.color.setScalar(night?.856:1.15);};
  };
}
