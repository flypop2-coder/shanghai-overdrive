import * as T from 'three';
import {Batch,meshInto,linear} from './city-geometry.js';
import {pt,len} from './pujiang-detail.js';

// Render the painted lettering and stainless fasteners in the plane of
// the disc. No aerial photographs are used as textures.
function lettering(){
  if(typeof document==='undefined')return null;
  const surface=document.createElement('canvas'),g=surface.getContext('2d');
  surface.width=surface.height=1536;
  const light=g.createRadialGradient(710,540,120,768,768,770);
  light.addColorStop(0,'#fffefc');light.addColorStop(.89,'#fafafa');light.addColorStop(1,'#e5e8ec');
  g.fillStyle=light;g.fillRect(0,0,1536,1536);
  g.translate(768,768);
  g.strokeStyle='#a5abb3';g.lineWidth=1.6;g.beginPath();g.arc(0,0,713,0,Math.PI*2);g.stroke();
  for(let i=0;i<72;i++){
    g.fillStyle='#686d73';g.beginPath();g.arc(738,0,2.45,0,Math.PI*2);g.fill();
    g.rotate(Math.PI/36);
  }
  g.fillStyle='#173b79';g.textAlign='left';
  function word(text,x,y,width,font){
    g.save();g.font=font;g.translate(x,y);g.scale(width/g.measureText(text).width,1);
    g.fillText(text,0,0);g.restore();
  }
  word('The',-366,-53,453,'500 201px Helvetica, Arial, sans-serif');
  word('Stage',-276,89,662,'500 198px Helvetica, Arial, sans-serif');
  g.fillRect(-300,-170,17,260);
  word('白玉兰观景台',-119,217,386,'600 51px "PingFang SC",system-ui,sans-serif');
  const map=new T.CanvasTexture(surface);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  return map;
}

// The polycarbonate screens diffuse light across their vertical flutes.
// Keep this effect local to the stairs and lift reveals.
function flutes(){
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  canvas.width=256;canvas.height=128;
  for(let x=0;x<256;x++){
    const v=201+36*Math.cos(Math.PI*x/8)+13*Math.cos(Math.PI*x/4)+5*Math.sin(Math.PI*x/32);
    ctx.fillStyle='rgb('+v+','+v+','+v+')';ctx.fillRect(x,0,1,128);
  }
  const edges=ctx.createLinearGradient(0,0,0,128);
  for(const [u,c]of [[0,'#00122769'],[.12,'#0a486020'],[.6,'#fff0'],[1,'#00152350']])edges.addColorStop(u,c);
  ctx.fillStyle=edges;ctx.fillRect(0,0,256,128);
  const map=new T.CanvasTexture(canvas);map.wrapS=T.RepeatWrapping;
  return map;
}

// Diffuse and reflected ceiling light in the polished dark stone, plus
// seams in the stone tiles. All coordinates are local to the same public
// concourse. No global environment change or per-panel light is needed.
function interiorFinish(material,floor){
  material.customProgramCacheKey=()=>floor?'magnolia-stone':'magnolia-cladding';
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 smpWorld;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nsmpWorld=position;');
    shader.fragmentShader='varying vec3 smpWorld;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 w=smpWorld;
      vec2 a=w.xz+vec2(193.804,2907.06);
      vec2 hall=mat2(.909,.417,-.417,.909)*a+vec2(0.,16.5);
      vec2 q=w.xz+vec2(225.74,2810.2975);
      vec2 shop=mat2(.882948,-.469472,.469472,.882948)*q;
      if(w.y<-.07){
        vec3 normal=normalize(cross(dFdx(w),dFdy(w)));
        vec2 uv=hall;
        float high=clamp((w.y+5.1)/3.92,0.,1.);
        float atStation=step(abs(hall.y),10.47)*step(-101.,hall.x)*step(hall.x,19.);
        float entrance=step(abs(shop.x),8.)*step(-2.,shop.y)*step(shop.y,12.);
        float glow=.82+.15*high+.12*pow(abs(sin(1.21*hall.x+1.06*hall.y)),7.);
        outgoingLight*=glow*(.83+.17*abs(normal.y));
        if(abs(normal.y)>.87&&w.y< -4.984){
          vec2 p=uv/.8;
          vec2 delta=abs(fract(p+.5)-.5);
          vec2 g=smoothstep(vec2(.002),vec2(.008)+fwidth(p)*.18,delta);
          float joints=mix(1.,min(g.x,g.y),.2*(1.-smoothstep(.01,.28,fwidth(p.x))));
          vec2 cameraRay=(w.xz-cameraPosition.xz)/max(.31,cameraPosition.y-w.y);
          vec2 reflected=uv+mat2(.909,.417,-.417,.909)*cameraRay*3.25;
          float strip=abs(abs(reflected.y)-3.8);
          float pool=.47+.53*cos(1.24*reflected.x);
          float joint=abs(fract((reflected.y+1.2)*.187)-.5);
          float highlight=exp(-strip*3.8)*.22+pool*.044+exp(-joint*18.)*.057;
          outgoingLight*=joints;
          outgoingLight+=mix(vec3(1.,.91,.73),vec3(.71,.88,1.),atStation)*
            highlight*(1.-entrance)*(.43+.57*atStation);
          if(entrance>.5){
            float reflection=pow(abs(cos(shop.y*1.12)),12.)*.027+
              .104*exp(-abs(abs(shop.x+5.35)-1.87)*6.);
            outgoingLight+=vec3(.93,.034,.022)*reflection;
          }
        }
        if(abs(normal.y)<.3){
          float fade=min(smoothstep(0.,.19,high),1.-smoothstep(.8,1.,high));
          outgoingLight*=.64+.36*fade;
          outgoingLight+=vec3(.051,.048,.043)*exp(-abs(high-.61)*8.)*(1.-entrance);
        }
        if(high>.81)outgoingLight*=.76;
      }else if(w.y>290.&&w.y<319.49){
        float rr=length(q);
        float above=w.y>310.?w.y-311.52:w.y-296.4;
        float light=.60+.41*exp(-abs(above-1.94)*.77);
        if(rr<15.2){
          outgoingLight*=light*(.79+.21*cos(.45*shop.x+.81*shop.y));
          if(above<.05){
            float ring=abs(fract((rr-5.)/3.97+.5)-.5);
            outgoingLight+=vec3(.084,.116,.15)*exp(-ring*16.);
          }
        }else{
          outgoingLight*=.8+.14*sin(w.y*1.2)+.11*cos(rr*1.6);
        }
      }
      #include <opaque_fragment>`);
  };
}

export function stageFinish(k){
  const terrazzo=new Batch(),paint=new Batch(),acrylic=new Batch(),guard=new Batch(),disc=new Batch(),lamp=new Batch();
  const wall=(a,b,base,height)=>k.face(k.walls,a,b,base,height,0xffffff);
  function screen(a,b,y,Y,h,H,color){
    const width=len(a,b)/.66;
    acrylic.quad(pt(a,y),pt(b,Y),pt(b,Y+H),pt(a,y+h),linear(color),
      [[0,0],[width,0],[width,1],[0,1]]);
  }
  function glass(a,b,y,h=2.14,edge=true){
    k.face(guard,a,b,y,h,0x8ec4d8);
    wall(a,b,y-.15,h+.15);
    k.beam(a,b,y-.04,.064,.09,0x345165);
    k.beam(a,b,y+h-.013,.024,.018,0x76a4ad);
    if(edge)k.box(a,y,.014,.014,h,0x548491);
  }
  function install(model,night){
    const mats=[];
    function add(batch,name,props={},walk=false){
      if(!batch.p.length)return;
      const m=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,...props});
      const mesh=meshInto(k.group,batch,m);
      mesh.name=name;
      if(walk)mesh.userData.walkSurface='paving';
      if(props.transparent)mesh.renderOrder=3;
      mats.push(m);return m;
    }
    const floors=add(terrazzo,'白玉兰 · 水磨石与着色踏步',{},true);
    const walls=add(paint,'白玉兰 · 金属烤漆和电梯门');
    if(floors)interiorFinish(floors,true);
    if(walls)interiorFinish(walls,false);
    const panels=add(acrylic,'白玉兰 · 竖纹透光板',{map:acrylic.p.length?flutes():null});
    const title=add(disc,'白玉兰 · The Stage 圆台',{map:disc.p.length?lettering():null},true);
    const glass=add(guard,'白玉兰 · 无框玻璃',{transparent:true,depthWrite:false,opacity:.109});
    const light=add(lamp,'白玉兰 · 透光地坪和灯带');
    const set=model.setNight,release=model.release;
    model.setNight=value=>{
      set(value);
      floors?.color.setHex(value?0xc2cbea:0xffffff);
      walls?.color.setHex(value?0xb5bae1:0xffffff);
      title?.color.setHex(value?0xe3e9ff:0xffffff);
      panels?.color.setScalar(value?1.12:.98);
      light?.color.setScalar(value?1.5:.97);
      if(glass)glass.opacity=value?.088:.109;
    };
    model.release=()=>{
      for(const m of mats){m.map?.dispose();m.dispose();}
      release();
    };
    model.setNight(night);
  }
  return {k,terrazzo,paint,acrylic,guard,disc,lamp,wall,screen,glass,install};
}
